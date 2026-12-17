import type { Lesson } from '../types';
import { currentLanguage, inLanguageScript, languageOfSpeech, speechLangFor } from './language';
import { builtInSupported, builtInVoice, playPcm, prepareVoice, stopBuiltIn, synthesisPieces, synthesize } from './piperVoice';
import { translationOf, translationReady } from './translator';

// Browser speech APIs. Availability depends on the browser (Chrome and Edge work best).
interface RecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: (() => void) | null;
  start: () => void;
}
type RecognitionCtor = new () => RecognitionInstance;

export type AccentStatus = 'exact' | 'similar' | 'none';

export function listenOnce(onText: (text: string) => void, onError: (message: string) => void): boolean {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  if (!Ctor) {
    onError('Voice search is not supported by this browser. Try Chrome or Edge.');
    return false;
  }
  const rec = new Ctor();
  // Listens in the language chosen in Settings.
  rec.lang = speechLangFor();
  rec.continuous = false;
  rec.interimResults = false;
  rec.onresult = (e) => {
    const text = e.results[0]?.[0]?.transcript?.trim();
    if (text) onText(text);
  };
  rec.onerror = () => onError('Could not hear a search. Please try again.');
  rec.start();
  return true;
}

const normalise = (code: string) => code.replace('_', '-').toLowerCase();

export function availableVoices(): SpeechSynthesisVoice[] {
  return 'speechSynthesis' in window ? window.speechSynthesis.getVoices() : [];
}

// Chooses the installed voice for an accent: exact match, then any English voice.
export function voiceFor(lang: string): SpeechSynthesisVoice | undefined {
  const voices = availableVoices();
  return voices.find((v) => normalise(v.lang) === normalise(lang)) ?? voices.find((v) => normalise(v.lang).startsWith(lang.slice(0, 2).toLowerCase()));
}

export function accentStatus(lang: string): AccentStatus {
  const voices = availableVoices();
  if (voices.some((v) => normalise(v.lang) === normalise(lang))) return 'exact';
  if (voices.some((v) => normalise(v.lang).startsWith(lang.slice(0, 2).toLowerCase()))) return 'similar';
  return 'none';
}

// The parts of a lesson in reading order. Headings are separate parts, so they can be read in the
// learner's language even when the lesson itself is in English.
export function lessonSpeechText(lesson: Lesson): string[] {
  return [
    lesson.overview,
    ...lesson.sections.flatMap((s) => [s.heading, s.body]),
    'Key points',
    ...lesson.keyPoints,
    'Takeaways',
    ...lesson.takeaways,
  ].filter((part) => part && part.trim());
}

// ---- Reading aloud in the learner's language ----

// Splits text into pieces of a few sentences: browsers stop long utterances part way.
export function speechPieces(text: string, size = 600): string[] {
  const sentences = text.replace(/\s+/g, ' ').match(/[^.!?।]+[.!?।]*\s*/g) ?? [text];
  const pieces: string[] = [];
  let current = '';
  for (const sentence of sentences) {
    if (current && current.length + sentence.length > size) {
      pieces.push(current.trim());
      current = '';
    }
    current += sentence;
  }
  if (current.trim()) pieces.push(current.trim());
  return pieces;
}

// The voice language for reading aloud: the Settings language, or the chosen English accent.
export function readAloudLang(accent: string): string {
  return currentLanguage() === 'English' ? accent : speechLangFor();
}


export interface SpokenPiece {
  text: string;
  lang: string;
}

// What to say, and in which voice. Text the translation files have is said in the learner's
// language; text already in that language (a lesson written in Tamil, or textLanguage says so) too.
// English that is not in the files (a lesson written in English) is said with the English accent,
// because a Tamil or Hindi voice cannot read English words.
export function spokenPieces(parts: string[], accent: string = 'en-US', textLanguage?: string): SpokenPiece[] {
  const language = currentLanguage();
  const pieces: SpokenPiece[] = [];
  for (const part of parts) {
    if (language === 'English') {
      speechPieces(part).forEach((text) => pieces.push({ text, lang: accent }));
      continue;
    }
    const native = speechLangFor(language);
    const translated = translationOf(part);
    if (translated !== undefined) {
      speechPieces(translated).forEach((text) => pieces.push({ text, lang: native }));
      continue;
    }
    for (const text of speechPieces(part)) {
      const inLanguage = textLanguage === language || inLanguageScript(text, language);
      pieces.push({ text, lang: inLanguage ? native : accent });
    }
  }
  return pieces;
}

// ---- One player for everything spoken (lessons, previews, the interviewer) ----
//
// Each piece is said with a voice installed on the device when there is one for its language.
// Otherwise the app's built-in voice for that language is used (downloaded once, then offline;
// see piperVoice.ts), so every language can be read aloud on every device.

let generation = 0;
let queue: Promise<void> = Promise.resolve();

export function stopAllSpeech(): void {
  generation++;
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  stopBuiltIn();
}

// Chrome and Edge load voices asynchronously. Until they load the list is empty, so the
// female voice cannot be chosen yet. Runs the callback once voices are available, or after 1s.
export function afterVoicesLoad(run: () => void): void {
  if (!('speechSynthesis' in window) || window.speechSynthesis.getVoices().length > 0) {
    run();
    return;
  }
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    window.speechSynthesis.removeEventListener("voiceschanged", finish);
    run();
  };
  window.speechSynthesis.addEventListener("voiceschanged", finish);
  setTimeout(finish, 1000);
}

// A voice installed on this device for the language (one that works offline is preferred).
export function deviceVoice(lang: string): SpeechSynthesisVoice | undefined {
  const base = lang.slice(0, 2).toLowerCase();
  const same = availableVoices().filter((v) => normalise(v.lang).startsWith(base));
  return same.find((v) => v.localService && normalise(v.lang) === normalise(lang)) ?? same.find((v) => v.localService);
}

function utter(text: string, lang: string, voice: SpeechSynthesisVoice | undefined, onStart: () => void): Promise<void> {
  return new Promise((resolve) => {
    if (!('speechSynthesis' in window)) return resolve();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    if (voice) u.voice = voice;
    u.onstart = onStart;
    u.onend = () => resolve();
    u.onerror = () => resolve();
    window.speechSynthesis.speak(u);
  });
}

async function sayBuiltIn(text: string, language: string, gen: number, onStart: () => void): Promise<void> {
  await prepareVoice(language);
  const parts = synthesisPieces(text);
  let next = parts.length ? synthesize(parts[0]) : null;
  for (let i = 0; i < parts.length && next; i++) {
    const { pcm, sampleRate } = await next;
    if (gen !== generation) return;
    // The next piece is made while this one plays.
    next = i + 1 < parts.length ? synthesize(parts[i + 1]) : null;
    onStart();
    await playPcm(pcm, sampleRate);
    if (gen !== generation) return;
  }
}

export interface PlayOptions {
  onStart?: () => void;
  onEnd?: () => void;
  // Picks a device voice for a language (the interviewer prefers a female voice).
  pickVoice?: (lang: string) => SpeechSynthesisVoice | undefined;
  // Wait for what is already being said instead of stopping it (the interviewer's lines).
  queue?: boolean;
}

// Says the pieces in order. onEnd runs when all are said, not when they are stopped.
export function playPieces(pieces: SpokenPiece[], opts: PlayOptions = {}): void {
  if (!opts.queue) stopAllSpeech();
  const gen = generation;
  let started = false;
  const markStart = () => {
    if (started) return;
    started = true;
    opts.onStart?.();
  };
  queue = queue
    .then(async () => {
      for (const piece of pieces) {
        if (gen !== generation) return;
        const language = languageOfSpeech(piece.lang);
        const local = opts.pickVoice?.(piece.lang) ?? deviceVoice(piece.lang);
        if (language === 'English' || (local && local.localService)) {
          await utter(piece.text, piece.lang, local ?? voiceFor(piece.lang), markStart);
        } else if (builtInVoice(language) && builtInSupported()) {
          try {
            await sayBuiltIn(piece.text, language, gen, markStart);
          } catch {
            // Not downloaded and offline, for example: an online device voice is the last resort.
            if (gen === generation) await utter(piece.text, piece.lang, voiceFor(piece.lang), markStart);
          }
        } else {
          await utter(piece.text, piece.lang, voiceFor(piece.lang), markStart);
        }
      }
      if (gen === generation) opts.onEnd?.();
    })
    .catch(() => {
      if (gen === generation) opts.onEnd?.();
    });
}

// Whether anything can be read aloud in this browser.
export function canSpeak(): boolean {
  return 'speechSynthesis' in window || builtInSupported();
}

// Reads text aloud in the learner's language (see spokenPieces). Works offline once the language's
// voice is on the device. Returns false when the browser cannot speak at all.
export function speakText(text: string | string[], onEnd?: () => void, accent: string = 'en-US', textLanguage?: string): boolean {
  if (!canSpeak()) return false;
  stopAllSpeech();
  const gen = generation;
  void translationReady()
    .then(() => new Promise<void>((loaded) => afterVoicesLoad(loaded)))
    .then(() => {
      if (gen !== generation) return;
      const pieces = spokenPieces(Array.isArray(text) ? text : [text], accent, textLanguage);
      if (pieces.length === 0) return onEnd?.();
      playPieces(pieces, { onEnd });
    });
  return true;
}

export function stopReading() {
  stopAllSpeech();
}
