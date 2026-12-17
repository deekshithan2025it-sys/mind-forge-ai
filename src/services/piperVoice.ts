// Built-in voices for reading aloud, so every language can be read aloud on every device, even one
// with no voice installed for it. Each language's voice is downloaded once (the first time it is
// needed, or from Settings), kept in the browser's storage, and then works without the internet.
// The work happens in a background worker (piperWorker.ts); this file asks it and plays the audio.
import { useSyncExternalStore } from 'react';
import ortWasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import phonemizeWasmUrl from '@diffusionstudio/piper-wasm/build/piper_phonemize.wasm?url';
import phonemizeDataUrl from '@diffusionstudio/piper-wasm/build/piper_phonemize.data?url';
import type { EngineAssets, VoiceFiles, WorkerReply, WorkerRequest } from './piperWorker';

// Piper voices (https://github.com/rhasspy/piper), from https://huggingface.co/rhasspy/piper-voices.
const HF = 'https://huggingface.co/rhasspy/piper-voices/resolve/main';
interface BuiltInVoice {
  name: string;
  path: string;
  mb: number;
}
const VOICES: Record<string, BuiltInVoice> = {
  Tamil: { name: 'ta_IN-google-medium', path: 'ta/ta_IN/google/medium', mb: 77 },
  Hindi: { name: 'hi_IN-priyamvada-medium', path: 'hi/hi_IN/priyamvada/medium', mb: 64 },
  Malayalam: { name: 'ml_IN-google-medium', path: 'ml/ml_IN/google/medium', mb: 77 },
  Telugu: { name: 'te_IN-google-medium', path: 'te/te_IN/google/medium', mb: 77 },
  French: { name: 'fr_FR-siwis-medium', path: 'fr/fr_FR/siwis/medium', mb: 63 },
};
// The speech engine itself, downloaded with the first voice and shared by all of them.
export const ENGINE_MB = 34;

// Shown in Settings: the voices' licences ask for this credit.
export const VOICE_CREDITS =
  'Built-in voices: Piper (MIT). Voice data: Google crowd-sourced speech corpora for Tamil, Telugu and Malayalam (CC BY-SA 4.0), ' +
  'IndicTTS Hindi via AI4Bharat (CC BY-NC-SA 4.0, non-commercial use), SIWIS French (CC BY 4.0). Speech sounds: eSpeak NG (GPL-3.0).';

const files = (v: BuiltInVoice): VoiceFiles => ({
  model: `${HF}/${v.path}/${v.name}.onnx`,
  config: `${HF}/${v.path}/${v.name}.onnx.json`,
  modelBytes: v.mb * 1_000_000,
});

const absolute = (u: string) => new URL(u, location.href).href;
const assets = (): EngineAssets => ({ ortWasm: absolute(ortWasmUrl), phonemizeWasm: absolute(phonemizeWasmUrl), phonemizeData: absolute(phonemizeDataUrl) });

export function builtInVoice(language: string): { mb: number } | undefined {
  const v = VOICES[language];
  return v && { mb: v.mb };
}

// Whether this browser can run the built-in voices.
export function builtInSupported(): boolean {
  return typeof Worker !== 'undefined' && typeof caches !== 'undefined' && typeof WebAssembly !== 'undefined' && typeof AudioContext !== 'undefined';
}

// ---- Status, for the progress shown on screen ----

export interface VoiceStatus {
  language: string;
  phase: 'downloading' | 'error';
  percent?: number;
  message?: string;
}
let status: VoiceStatus | null = null;
const listeners = new Set<() => void>();
function setStatus(next: VoiceStatus | null) {
  status = next;
  listeners.forEach((l) => l());
}
export function useVoiceStatus(): VoiceStatus | null {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => status,
  );
}
export function clearVoiceStatus(): void {
  setStatus(null);
}

// ---- The worker ----

let worker: Worker | null = null;
let nextId = 1;
const waiting = new Map<number, { resolve: (v: WorkerReply) => void; reject: (e: Error) => void }>();

function getWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL('./piperWorker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (e: MessageEvent<WorkerReply>) => {
    const msg = e.data;
    if (msg.type === 'progress') {
      setStatus({ language: msg.lang, phase: 'downloading', percent: Math.round((msg.loaded / msg.total) * 100) });
      return;
    }
    const w = waiting.get(msg.id);
    if (!w) return;
    waiting.delete(msg.id);
    if (msg.type === 'error') w.reject(new Error(msg.message));
    else w.resolve(msg);
  };
  worker.onerror = () => {
    waiting.forEach((w) => w.reject(new Error('The voice engine stopped.')));
    waiting.clear();
    worker = null;
  };
  return worker;
}

type WithoutId<T> = T extends unknown ? Omit<T, 'id'> : never;
type Request = WithoutId<WorkerRequest>;
function ask(req: Request): Promise<WorkerReply> {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    waiting.set(id, { resolve, reject });
    getWorker().postMessage({ ...req, id } as WorkerRequest);
  });
}

let prepared = '';
let preparing: Promise<void> | null = null;
let preparingLang = '';

// Downloads the language's voice if needed and loads it. Progress is shown through useVoiceStatus.
export function prepareVoice(language: string): Promise<void> {
  const v = VOICES[language];
  if (!v) return Promise.reject(new Error(`There is no built-in voice for ${language}.`));
  if (prepared === language) return Promise.resolve();
  if (preparing && preparingLang === language) return preparing;
  preparingLang = language;
  // Ask the browser to keep the voices when storage runs low.
  void navigator.storage?.persist?.();
  preparing = ask({ type: 'prepare', lang: language, voice: files(v), assets: assets() })
    .then(() => {
      prepared = language;
      setStatus(null);
    })
    .catch((err: Error) => {
      prepared = '';
      setStatus({ language, phase: 'error', message: navigator.onLine ? err.message : 'offline' });
      throw err;
    })
    .finally(() => {
      preparing = null;
    });
  return preparing;
}

export async function synthesize(text: string): Promise<{ pcm: Float32Array; sampleRate: number }> {
  const reply = await ask({ type: 'synth', text });
  if (reply.type !== 'audio') throw new Error('No audio was made.');
  return { pcm: reply.pcm, sampleRate: reply.sampleRate };
}

// The languages whose voice is already stored on this device.
export async function storedVoices(): Promise<string[]> {
  if (!builtInSupported()) return [];
  const reply = await ask({ type: 'stored', voices: Object.fromEntries(Object.entries(VOICES).map(([l, v]) => [l, files(v)])), assets: assets() });
  return reply.type === 'done' ? (reply.result as string[]) : [];
}

export async function removeVoice(language: string): Promise<void> {
  const v = VOICES[language];
  if (!v) return;
  await ask({ type: 'remove', voice: files(v) });
  if (prepared === language) prepared = '';
}

// Pieces short enough to be spoken quickly: the first sentence plays while the next is prepared.
export function synthesisPieces(text: string, size = 220): string[] {
  const sentences = text.replace(/\s+/g, ' ').match(/[^.!?।]+[.!?।]*\s*/g) ?? [text];
  const pieces: string[] = [];
  let current = '';
  for (const s of sentences) {
    if (current && current.length + s.length > size) {
      pieces.push(current.trim());
      current = '';
    }
    if (s.length > size) {
      // A very long sentence: split at commas or spaces.
      for (const part of s.match(new RegExp(`.{1,${size}}(\\s|,|$)`, 'g')) ?? [s]) if (part.trim()) pieces.push(part.trim());
      continue;
    }
    current += s;
  }
  if (current.trim()) pieces.push(current.trim());
  return pieces.filter((p) => /\p{L}|\p{N}/u.test(p));
}

// ---- Playing audio ----

let audio: AudioContext | null = null;
let playing: AudioBufferSourceNode | null = null;

// Plays samples; resolves when they finish or are stopped. Quiet voices are brought up to a normal level.
export async function playPcm(pcm: Float32Array, sampleRate: number): Promise<void> {
  audio ??= new AudioContext();
  if (audio.state === 'suspended') await audio.resume();
  let peak = 0;
  for (let i = 0; i < pcm.length; i++) peak = Math.max(peak, Math.abs(pcm[i]));
  const gain = peak > 0 ? Math.min(8, 0.9 / peak) : 1;
  const buffer = audio.createBuffer(1, pcm.length, sampleRate);
  const channel = buffer.getChannelData(0);
  for (let i = 0; i < pcm.length; i++) channel[i] = pcm[i] * gain;
  const source = audio.createBufferSource();
  source.buffer = buffer;
  source.connect(audio.destination);
  playing = source;
  await new Promise<void>((resolve) => {
    source.onended = () => resolve();
    source.start();
  });
  if (playing === source) playing = null;
}

export function stopBuiltIn(): void {
  try {
    playing?.stop();
  } catch {
    // already stopped
  }
  playing = null;
}
