// AI calls go through the FastAPI backend, which holds the API key on the server.
// The browser never sees the key. llmEnabled is set after sign-in from the backend's answer.
import { api } from './api';

// Live binding: screens read the current value each time they render.
export let llmEnabled = false;

export function setLlmEnabled(enabled: boolean): void {
  llmEnabled = enabled;
}

// The NVIDIA decision model marks text and code submissions. Screenshots still need the Anthropic model.
let decisionEnabled = false;

export function setDecisionEnabled(enabled: boolean): void {
  decisionEnabled = enabled;
}

export function markingAvailable(format: 'code' | 'text' | 'screenshot'): boolean {
  return llmEnabled || (decisionEnabled && format !== 'screenshot');
}

export function decisionMarkingEnabled(): boolean {
  return decisionEnabled;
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
