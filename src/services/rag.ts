// Retrieval-augmented answers (RAG) for every AI conversation in MindForge AI.
//
// 1. retrieveSources() asks the server for the passages that best answer the question. The server
//    searches by meaning with a multilingual embedding model (keywords if that is unavailable) over
//    the learner's journeys, the course library, the interview question bank and the app guide.
// 2. The passages are numbered and given to the chat model with the question and the conversation.
// 3. The model answers from them, cites them as [1], [2], and says so when they do not cover the question.
// 4. The sources it cited are shown under the answer.
import { api, ApiError, streamAiMessages } from './api';
import { askTeacher, type LlmMessage } from './llm';
import { replyLanguageRule } from './language';
import type { SourceRef } from '../types';

export type RetrieveScope = 'journey' | 'course' | 'interview' | 'help';

export interface Source {
  id: string;
  kind: string;
  title: string;
  text: string;
  journeyId?: string | null;
  step?: number | null;
  score: number;
}

export interface Retrieval {
  scopes: RetrieveScope[];
  journeyId?: string;
  step?: number;
  limit?: number;
}

export interface RagAnswer {
  text: string;
  sources: SourceRef[];
}

// The question the retriever searches with. A short follow-up ("why?", "example please") means little
// on its own, so the previous exchange is added to it.
export function retrievalQuery(question: string, history: { role: string; text: string }[] = []): string {
  const q = question.trim();
  if (q.length >= 60 || history.length === 0) return q.slice(0, 3000);
  const lastUser = [...history].reverse().find((m) => m.role === 'user')?.text ?? '';
  const lastAnswer = [...history].reverse().find((m) => m.role !== 'user')?.text ?? '';
  return `${q}\n(Follow-up to: ${lastUser.slice(0, 400)} ${lastAnswer.slice(0, 300)})`.slice(0, 3000);
}

export async function retrieveSources(query: string, retrieval: Retrieval): Promise<Source[]> {
  if (!query.trim()) return [];
  try {
    const { sources } = await api.retrieve({ query: query.slice(0, 4000), ...retrieval });
    return sources;
  } catch {
    // Retrieval is an improvement, not a requirement: answer without sources if it fails.
    return [];
  }
}

const SOURCE_CHARS = 1400;

// The numbered sources and the rules for using them, for the model's instructions.
export function sourcesBlock(sources: Source[]): string {
  if (sources.length === 0) {
    return `No passages from the course material matched this question. Answer from your own knowledge if you are confident it is correct, and say briefly that it is not covered in the course material. If you are not sure, say so rather than guess.`;
  }
  const list = sources.map((s, i) => `[${i + 1}] ${s.title}\n${s.text.slice(0, SOURCE_CHARS)}`).join('\n\n');
  return `Retrieved sources (from the learner's course material, found for this question):

${list}

How to use the sources:
- Base your answer on these sources whenever they are relevant, and cite them with their number in square brackets, like [1] or [2][3], right after the sentence that uses them.
- Do not invent facts, numbers or sources. Never cite a number that is not in the list above.
- If the sources do not cover part of the question, you may answer that part from your general knowledge, without a citation, and say that it goes beyond the course material. If you are not sure, say so.
- Do not list the sources at the end; they are shown to the learner automatically.`;
}

// The sources the answer actually cites, in the order of their numbers.
export function citedSources(answer: string, sources: Source[]): SourceRef[] {
  const used = new Set<number>();
  for (const m of answer.matchAll(/\[(\d{1,2})\]/g)) {
    const n = Number(m[1]);
    if (n >= 1 && n <= sources.length) used.add(n);
  }
  return [...used]
    .sort((a, b) => a - b)
    .map((n) => {
      const s = sources[n - 1];
      return { n, title: s.title, kind: s.kind, ...(s.journeyId ? { journeyId: s.journeyId } : {}), ...(s.step ? { step: s.step } : {}) };
    });
}

// Citation numbers refer to this answer's own source list, so an answer that cites nothing shows none.
export function stripUnknownCitations(answer: string, count: number): string {
  return answer.replace(/\[(\d{1,2})\]/g, (all, n) => (Number(n) >= 1 && Number(n) <= count ? all : ''));
}

export const AI_BUSY_MESSAGE = "Sorry, I couldn't answer just now because the AI service is busy. Please try again in a moment.";

export interface AskOptions {
  // What the assistant is and how it should behave (without sources or language rules).
  system: string;
  question: string;
  // Earlier messages of this conversation, oldest first.
  history?: LlmMessage[];
  retrieval: Retrieval;
  // Search with this instead of the question (for example a question plus the student's answer).
  query?: string;
  maxTokens?: number;
  onText?: (soFar: string) => void;
  signal?: AbortSignal;
}

// Retrieves sources, then streams an answer grounded in them, in the learner's language.
// Falls back to an ordinary (non-streamed) request if streaming fails, and throws if both fail.
export async function askWithSources(options: AskOptions): Promise<RagAnswer> {
  const { question, history = [], retrieval, maxTokens = 1800, onText, signal } = options;
  const sources = await retrieveSources(options.query ?? question, retrieval);
  const language = replyLanguageRule();
  const system = [options.system, language, sourcesBlock(sources)].filter(Boolean).join('\n\n').slice(0, 58000);
  const messages: LlmMessage[] = [...history, { role: 'user', content: question.slice(0, 19000) }];

  let soFar = '';
  let raw = '';
  try {
    raw = await streamAiMessages(
      { system, messages, maxTokens },
      (piece) => {
        soFar += piece;
        onText?.(stripUnknownCitations(soFar, sources.length));
      },
      signal,
    );
  } catch (err) {
    if (signal?.aborted) raw = soFar;
    else {
      if (err instanceof ApiError && err.status === 401) throw err;
      raw = await askTeacher(system, messages, maxTokens);
      onText?.(stripUnknownCitations(raw, sources.length));
    }
  }
  const text = stripUnknownCitations(raw.trim(), sources.length);
  return { text, sources: citedSources(text, sources) };
}
