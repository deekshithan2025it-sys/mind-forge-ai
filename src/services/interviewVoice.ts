import { translateTexts } from './translator';
import { availableVoices, voiceFor } from './speech';
import type { ReadAloudAccent } from '../types';

// Voice for the mock interview, using the browser's built-in speech features (no AI call,
// no API key). Recognition works in Chrome and Edge. The reactions below are scripted
// lines chosen by answer length. They are NOT an AI judgement of the answer.

export const INTERVIEWER_NAME = 'Valkyrie';

export function voiceSupport() {
  const w = window as unknown as Record<string, unknown>;
  return {
    speech: 'speechSynthesis' in window,
    listening: Boolean(w.SpeechRecognition || w.webkitSpeechRecognition),
  };
}

// Installed voice names that are usually female (Windows, macOS, Chrome and Edge voices).
const FEMALE_VOICE_HINTS = ["zira", "aria", "jenny", "libby", "sonia", "hazel", "susan", "samantha", "karen", "moira", "fiona", "kathy", "emma", "ava", "serena", "female"];
const MALE_VOICE_HINTS = ["david", "mark", "guy", "ryan", "george", "male"];

// Chooses a female voice for the accent, preferring an exact language match.
// Returns undefined when none is installed, so the caller can fall back.
export function femaleVoiceFor(lang: string): SpeechSynthesisVoice | undefined {
  const norm = (code: string) => code.replace("_", "-").toLowerCase();
  const base = lang.slice(0, 2).toLowerCase();
  const isFemale = (voice: SpeechSynthesisVoice) => {
    const name = voice.name.toLowerCase();
    return FEMALE_VOICE_HINTS.some((h) => name.includes(h)) && !MALE_VOICE_HINTS.some((h) => name.includes(h));
  };
  const sameLanguage = availableVoices().filter((voice) => norm(voice.lang).startsWith(base));
  return sameLanguage.find((voice) => norm(voice.lang) === norm(lang) && isFemale(voice)) ?? sameLanguage.find(isFemale);
}

// Chrome and Edge load voices asynchronously. Until they load the list is empty, so the
// female voice cannot be chosen yet. Runs the callback once voices are available, or after 1s.
function afterVoicesLoad(run: () => void): void {
  if (window.speechSynthesis.getVoices().length > 0) {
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

// Adds a line to the speech queue. Unlike speech.speak(), it does not cancel lines already
// queued, so a reaction is spoken before the next question.
export function sayLine(text: string, lang: string, onEnd?: () => void, onStart?: () => void): void {
  if (!('speechSynthesis' in window)) {
    onEnd?.();
    return;
  }
  afterVoicesLoad(() => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    const voice = femaleVoiceFor(lang) ?? voiceFor(lang);
    if (voice) utterance.voice = voice;
    utterance.onstart = () => onStart?.();
    utterance.onend = () => onEnd?.();
    // Cancelling the queue also raises an error. That is not a finished line, so it is ignored.
    utterance.onerror = (e) => {
      if (e.error !== "interrupted" && e.error !== "canceled") onEnd?.();
    };
    window.speechSynthesis.speak(utterance);
  });
}

export function stopSpeaking() {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
}

export const questionLine = (number: number, text: string) => `Question ${number}. ${text}`;

const SHORT = [
  'Thank you. Could you give a little more detail next time?',
  'Okay, noted. Try adding a specific example if you can.',
];
const MEDIUM = [
  'Thank you. That is a clear answer.',
  'Good, thank you. I follow your reasoning.',
];
const LONG = [
  'Thank you, that was thorough.',
  'Excellent detail. Thank you for explaining it so well.',
];
const EMPTY = [
  'No problem. Let us move on.',
  'That is fine. We will go to the next question.',
];
const TIMED_OUT = ['Time is up. Thank you for what you have said.'];

// Chooses a scripted reaction by how much the student said. Not a judgement of meaning.
export function reactionFor(answer: string, timedOut: boolean): string {
  const words = answer.trim().split(/\s+/).filter(Boolean).length;
  const pool = words === 0 ? EMPTY : timedOut ? TIMED_OUT : words < 25 ? SHORT : words <= 80 ? MEDIUM : LONG;
  return pool[Math.floor(Math.random() * pool.length)];
}

// ---- Speech recognition (answering by voice) ----

interface RecognitionResult {
  isFinal: boolean;
  0: { transcript: string };
}
interface RecognitionEvent {
  resultIndex: number;
  results: ArrayLike<RecognitionResult>;
}
interface RecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}
type RecognitionCtor = new () => RecognitionInstance;

export interface Listener {
  stop(): void;
}

const ERROR_MESSAGES: Record<string, string> = {
  'not-allowed': 'Microphone access is blocked. Allow the microphone for this site to answer by voice.',
  'service-not-allowed': 'Microphone access is blocked. Allow the microphone for this site to answer by voice.',
  'audio-capture': 'No microphone was found. You can type your answer instead.',
  network: 'Voice recognition needs an internet connection in this browser. You can type your answer instead.',
};

// Listens until stop() is called. Final phrases go to onFinal, and the phrase being
// spoken goes to onInterim. Returns null when the browser cannot listen.
export function startListening(opts: {
  lang: string;
  onInterim: (text: string) => void;
  onFinal: (text: string) => void;
  onError: (message: string) => void;
}): Listener | null {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  if (!Ctor) {
    opts.onError('Voice answers need Chrome or Edge. You can type your answer instead.');
    return null;
  }
  const rec = new Ctor();
  rec.lang = opts.lang;
  rec.continuous = true;
  rec.interimResults = true;
  let active = true;

  rec.onresult = (e) => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) opts.onFinal(r[0].transcript.trim());
      else interim += r[0].transcript;
    }
    opts.onInterim(interim.trim());
  };
  rec.onerror = (e) => {
    if (e.error === 'no-speech') return; // silence is normal; recognition restarts below
    active = false;
    opts.onError(ERROR_MESSAGES[e.error] ?? 'Voice recognition stopped. You can type your answer instead.');
  };
  // Browsers end recognition after a pause, so restart it while the student is still answering.
  rec.onend = () => {
    if (!active) return;
    try {
      rec.start();
    } catch {
      active = false;
    }
  };

  try {
    rec.start();
  } catch {
    opts.onError('Voice recognition could not start. You can type your answer instead.');
    return null;
  }
  return {
    stop() {
      active = false;
      try {
        rec.stop();
      } catch {
        // already stopped
      }
    },
  };
}

// Speaks a line in the learner's language: it is translated first (from the translation cache when
// possible). Lines are translated and queued in order, so a reaction is still spoken before the next question.
let lineQueue: Promise<void> = Promise.resolve();

export function sayLineInLanguage(text: string, lang: string, onEnd?: () => void, onStart?: () => void): void {
  lineQueue = lineQueue
    .then(() => translateTexts([text]))
    .then(([spoken]) => sayLine(spoken, lang, onEnd, onStart))
    .catch(() => sayLine(text, lang, onEnd, onStart));
}