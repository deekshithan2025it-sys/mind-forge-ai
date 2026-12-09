// Connection to a real AI model (Anthropic Messages API).
// Set VITE_ANTHROPIC_API_KEY in a .env.local file in the project root.
// A key used in the browser is visible to the user: fine for personal local use.
// A shared deployment should call the model through a FastAPI backend.
const API_KEY = import.meta.env.VITE_ANTHROPIC_API_KEY as string | undefined;
const MODEL = (import.meta.env.VITE_ANTHROPIC_MODEL as string | undefined) ?? 'claude-sonnet-5-5';

export const llmEnabled = Boolean(API_KEY);

export type ContentBlock =
  | { type: 'text'; text: string }
  | { type: 'image'; source: { type: 'base64'; media_type: 'image/jpeg' | 'image/png'; data: string } };

export interface LlmMessage {
  role: 'user' | 'assistant';
  content: string | ContentBlock[];
}

export async function askTeacher(system: string, messages: LlmMessage[], maxTokens = 900): Promise<string> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': API_KEY ?? '',
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({ model: MODEL, max_tokens: maxTokens, system, messages }),
  });
  if (!res.ok) {
    throw new Error(`AI service returned status ${res.status}`);
  }
  const data = await res.json();
  return (data.content as { type: string; text?: string }[])
    .map((block) => block.text ?? '')
    .join('')
    .trim();
}
