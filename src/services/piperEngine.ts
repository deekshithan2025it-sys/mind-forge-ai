// Turns text into speech with a Piper voice, inside the app (no speech service, no internet once the
// voice is stored). Two parts:
//  1. piper_phonemize (eSpeak NG compiled to WebAssembly) turns the text into the voice's sound ids.
//  2. onnxruntime-web runs the voice model on those ids and returns the audio samples.
// This file only does the work; piperVoice.ts downloads, stores and plays. It takes the files as bytes,
// so it runs the same in the browser and in tests.
import * as ort from 'onnxruntime-web/wasm';

export interface PiperConfig {
  audio: { sample_rate: number };
  espeak: { voice: string };
  inference: { noise_scale: number; length_scale: number; noise_w: number };
  num_speakers?: number;
  speaker_id_map?: Record<string, number>;
}

export interface EngineFiles {
  ortWasm: ArrayBuffer;
  phonemizeWasm: ArrayBuffer;
  phonemizeData: ArrayBuffer;
}

interface PhonemizeModule {
  callMain(args: string[]): void;
}
type CreatePhonemize = (options: Record<string, unknown>) => Promise<PhonemizeModule>;

let ortReady = false;

// Sound ids for one piece of text. A fresh phonemizer is made for each piece: its main() runs once.
async function phonemeIds(create: CreatePhonemize, files: EngineFiles, voice: string, text: string): Promise<number[]> {
  return new Promise<number[]>((resolve, reject) => {
    let done = false;
    create({
      wasmBinary: files.phonemizeWasm,
      getPreloadedPackage: () => files.phonemizeData,
      print: (line: string) => {
        if (done) return;
        try {
          done = true;
          resolve(JSON.parse(line).phoneme_ids as number[]);
        } catch (err) {
          reject(err);
        }
      },
      printErr: () => {
        // eSpeak warnings (an unknown word, for example) are not fatal.
      },
    })
      .then((module) => {
        module.callMain(['-l', voice, '--input', JSON.stringify([{ text }]), '--espeak_data', '/espeak-ng-data']);
        if (!done) reject(new Error('The text could not be turned into speech sounds.'));
      })
      .catch(reject);
  });
}

export class PiperEngine {
  private constructor(
    private readonly session: ort.InferenceSession,
    private readonly config: PiperConfig,
    private readonly files: EngineFiles,
    private readonly create: CreatePhonemize,
  ) {}

  static async load(create: CreatePhonemize, files: EngineFiles, model: ArrayBuffer, config: PiperConfig): Promise<PiperEngine> {
    if (!ortReady) {
      ort.env.wasm.wasmBinary = files.ortWasm;
      // One thread: several threads need special server headers (cross-origin isolation).
      ort.env.wasm.numThreads = 1;
      ortReady = true;
    }
    const session = await ort.InferenceSession.create(new Uint8Array(model), { executionProviders: ['wasm'] });
    return new PiperEngine(session, config, files, create);
  }

  // Frees the voice's memory (a voice model is large).
  async release(): Promise<void> {
    await this.session.release();
  }

  get sampleRate(): number {
    return this.config.audio.sample_rate;
  }

  // Audio samples (mono, -1..1) for one piece of text.
  async synthesize(text: string): Promise<Float32Array> {
    const ids = await phonemeIds(this.create, this.files, this.config.espeak.voice, text.trim());
    const { noise_scale, length_scale, noise_w } = this.config.inference;
    const feeds: Record<string, ort.Tensor> = {
      input: new ort.Tensor('int64', BigInt64Array.from(ids.map((n) => BigInt(n))), [1, ids.length]),
      input_lengths: new ort.Tensor('int64', BigInt64Array.from([BigInt(ids.length)]), [1]),
      scales: new ort.Tensor('float32', Float32Array.from([noise_scale, length_scale, noise_w]), [3]),
    };
    // Voices recorded from many speakers: speaker 0 (a female speaker in the voices used here).
    if ((this.config.num_speakers ?? 1) > 1) feeds.sid = new ort.Tensor('int64', BigInt64Array.from([0n]), [1]);
    const result = await this.session.run(feeds);
    return result.output.data as Float32Array;
  }
}
