// AI calls go through the FastAPI backend, which holds the API keys on the server.
// The browser never sees a key. The flags below are set after sign-in from the backend's /ai/status answer.
import { api } from './api';

export interface AiFlags {
  // A chat model is available (Anthropic, or the NVIDIA-hosted chat model).
  enabled: boolean;
  // The NVIDIA decision model is available (interview scoring, and a fallback for marking and the mentor).
  decisionEnabled: boolean;
  // The chat model can read screenshots (Anthropic only).
  visionEnabled: boolean;
}

// Kept on globalThis so a development hot reload of this file does not reset the flags to off.
const store = globalThis as typeof globalThis & { __mindforgeAi?: AiFlags };
const flags = (): AiFlags => (store.__mindforgeAi ??= { enabled: false, decisionEnabled: false, visionEnabled: false });

export function setAiFlags(next: AiFlags): void {
  store.__mindforgeAi = { ...next };
}

// Asks the server which AI features are set up. Returns false if the server could not be reached.
export async function refreshAiFlags(): Promise<boolean> {
  try {
    const ai = await api.aiStatus();
    // A server older than the visionEnabled flag only had the Anthropic model, which reads screenshots.
    setAiFlags({ enabled: ai.enabled, decisionEnabled: ai.decisionEnabled, visionEnabled: ai.visionEnabled ?? ai.enabled });
    return true;
  } catch {
    return false;
  }
}

// True when no AI feature is known to be on, so it is worth asking the server again.
export function aiFlagsAllOff(): boolean {
  const f = flags();
  return !f.enabled && !f.decisionEnabled && !f.visionEnabled;
}

export function aiEnabled(): boolean {
  return flags().enabled;
}

export function decisionModelEnabled(): boolean {
  return flags().decisionEnabled;
}

export function markingAvailable(format: 'code' | 'text' | 'screenshot'): boolean {
  const f = flags();
  return format === 'screenshot' ? f.visionEnabled : f.enabled || f.decisionEnabled;
}

export type ContentBlock =
  | { type: 'text'; text: string }
  | { type: 'image'; source: { type: 'base64'; media_type: 'image/jpeg' | 'image/png'; data: string } };

export interface LlmMessage {
  role: 'user' | 'assistant';
  content: string | ContentBlock[];
}

export async function askTeacher(system: string, messages: LlmMessage[], maxTokens = 900): Promise<string> {
  return api.aiMessages({ system, messages, maxTokens }).then((r) => r.text);
}
