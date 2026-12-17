// Background worker for the built-in voices: downloads and stores the voice files, then turns text
// into audio, so the page does not freeze while speech is made. See piperVoice.ts.
/// <reference lib="webworker" />
import createPiperPhonemize from '@diffusionstudio/piper-wasm/build/piper_phonemize.js';
import { PiperEngine, type EngineFiles, type PiperConfig } from './piperEngine';

export const CACHE_NAME = 'mindforge-voices-v1';

export interface VoiceFiles {
  model: string; // .onnx address
  config: string; // .onnx.json address
  modelBytes: number; // size, for progress when the server does not send it
}
export interface EngineAssets {
  ortWasm: string;
  phonemizeWasm: string;
  phonemizeData: string;
}

export type WorkerRequest =
  | { type: 'prepare'; id: number; lang: string; voice: VoiceFiles; assets: EngineAssets }
  | { type: 'synth'; id: number; text: string }
  | { type: 'stored'; id: number; voices: Record<string, VoiceFiles>; assets: EngineAssets }
  | { type: 'remove'; id: number; voice: VoiceFiles };

export type WorkerReply =
  | { type: 'progress'; lang: string; loaded: number; total: number }
  | { type: 'done'; id: number; result?: unknown }
  | { type: 'audio'; id: number; pcm: Float32Array; sampleRate: number }
  | { type: 'error'; id: number; message: string };

const ctx = self as unknown as DedicatedWorkerGlobalScope;
const post = (reply: WorkerReply, transfer: Transferable[] = []) => ctx.postMessage(reply, transfer);

// Sizes of the engine files, for progress (they are the same for every language).
const ENGINE_BYTES = 15_000_000 + 700_000 + 18_100_000;

// A file from the store, or downloaded (reporting progress) and stored for next time.
async function stored(url: string, onBytes?: (n: number) => void): Promise<ArrayBuffer> {
  const cache = await caches.open(CACHE_NAME);
  const hit = await cache.match(url);
  if (hit) {
    const buf = await hit.arrayBuffer();
    onBytes?.(buf.byteLength);
    return buf;
  }
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`Download failed (${res.status}).`);
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.length;
    onBytes?.(value.length);
  }
  const bytes = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) {
    bytes.set(c, at);
    at += c.length;
  }
  await cache.put(url, new Response(bytes, { headers: { 'content-type': 'application/octet-stream' } }));
  return bytes.buffer;
}

let engine: PiperEngine | null = null;
let engineLang = '';
let engineFiles: EngineFiles | null = null;

async function prepare(lang: string, voice: VoiceFiles, assets: EngineAssets): Promise<void> {
  if (engine && engineLang === lang) return;
  const total = ENGINE_BYTES + voice.modelBytes;
  let loaded = 0;
  let last = 0;
  const count = (n: number) => {
    loaded += n;
    // Not every chunk: a message every 1%.
    if (loaded - last > total / 100 || loaded >= total) {
      last = loaded;
      post({ type: 'progress', lang, loaded: Math.min(loaded, total), total });
    }
  };
  const [ortWasm, phonemizeWasm, phonemizeData, model, config] = await Promise.all([
    engineFiles ? Promise.resolve(engineFiles.ortWasm).then((b) => (count(b.byteLength), b)) : stored(assets.ortWasm, count),
    engineFiles ? Promise.resolve(engineFiles.phonemizeWasm).then((b) => (count(b.byteLength), b)) : stored(assets.phonemizeWasm, count),
    engineFiles ? Promise.resolve(engineFiles.phonemizeData).then((b) => (count(b.byteLength), b)) : stored(assets.phonemizeData, count),
    stored(voice.model, count),
    stored(voice.config),
  ]);
  engineFiles = { ortWasm, phonemizeWasm, phonemizeData };
  const parsed = JSON.parse(new TextDecoder().decode(config)) as PiperConfig;
  // One voice at a time in memory: each is large.
  await engine?.release();
  engine = null;
  engine = await PiperEngine.load(createPiperPhonemize as never, engineFiles, model, parsed);
  engineLang = lang;
}

ctx.onmessage = async (e: MessageEvent<WorkerRequest>) => {
  const msg = e.data;
  try {
    if (msg.type === 'prepare') {
      await prepare(msg.lang, msg.voice, msg.assets);
      post({ type: 'done', id: msg.id });
    } else if (msg.type === 'synth') {
      if (!engine) throw new Error('No voice is loaded.');
      const pcm = await engine.synthesize(msg.text);
      // A copy the worker can hand over without copying again.
      const out = new Float32Array(pcm);
      post({ type: 'audio', id: msg.id, pcm: out, sampleRate: engine.sampleRate }, [out.buffer]);
    } else if (msg.type === 'stored') {
      const cache = await caches.open(CACHE_NAME);
      const engineReady = (await Promise.all(Object.values(msg.assets).map((u) => cache.match(u)))).every(Boolean);
      const langs: string[] = [];
      for (const [lang, v] of Object.entries(msg.voices)) if (engineReady && (await cache.match(v.model)) && (await cache.match(v.config))) langs.push(lang);
      post({ type: 'done', id: msg.id, result: langs });
    } else if (msg.type === 'remove') {
      const cache = await caches.open(CACHE_NAME);
      await cache.delete(msg.voice.model);
      await cache.delete(msg.voice.config);
      await engine?.release();
      engine = null;
      engineLang = '';
      post({ type: 'done', id: msg.id });
    }
  } catch (err) {
    post({ type: 'error', id: msg.id, message: err instanceof Error ? err.message : String(err) });
  }
};
