import type { Lesson } from '../types';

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
  rec.lang = 'en-US';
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

export function speak(text: string, onEnd?: () => void, lang: string = 'en-US'): boolean {
  if (!('speechSynthesis' in window)) return false;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang;
  const voice = voiceFor(lang);
  if (voice) utterance.voice = voice;
  utterance.onend = () => onEnd?.();
  window.speechSynthesis.speak(utterance);
  return true;
}

export function stopSpeaking() {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
}

export function lessonSpeechText(lesson: Lesson): string {
  return [
    lesson.overview,
    ...lesson.sections.map((s) => `${s.heading}. ${s.body}`),
    `Key points. ${lesson.keyPoints.join('. ')}`,
    `Takeaways. ${lesson.takeaways.join('. ')}`,
  ].join(' ');
}
