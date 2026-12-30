import { useSyncExternalStore } from 'react';
import type {
  CertificateInfo,
  Account,
  ChatMessage,
  InterviewAnswer,
  InterviewConfig,
  InterviewQuestion,
  InterviewRecord,
  Journey,
  Lesson,
  LessonTask,
  Mcq,
  QuestionEvaluation,
  Reminder,
  Settings,
  Step,
  UserPreferences,
} from '../types';

import type { ContentPayload } from './content';

// The preferences the backend stores: display preferences plus language and font settings.
export type StoredPreferences = UserPreferences & Settings;

// Address of the FastAPI backend. Set VITE_API_URL at build time to point at a deployed backend.
export const API_URL: string = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://127.0.0.1:8000/api/v1';

const TOKEN_KEY = 'mindforge-token';

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Storage is blocked. The user will be asked to sign in again on the next visit.
  }
}

export function hasToken(): boolean {
  return getToken() !== null;
}

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

// Called when the server rejects the saved sign-in. The session service registers it.
let onAuthLost: (() => void) | null = null;
export function setAuthLostHandler(handler: () => void): void {
  onAuthLost = handler;
}

function messageFrom(data: unknown, status: number): string {
  if (data && typeof data === 'object' && 'detail' in data) {
    const detail = (data as { detail: unknown }).detail;
    if (typeof detail === 'string') return detail;
    if (Array.isArray(detail)) {
      const first = detail[0] as { msg?: string; loc?: unknown[] } | undefined;
      if (first?.msg) {
        const field = first.loc?.[first.loc.length - 1];
        return field !== undefined ? `${first.msg} (${String(field)})` : first.msg;
      }
    }
  }
  return `Request failed (${status}).`;
}

// ---- Waiting for the server to wake up ----
// The hosted backend sleeps when nobody has used it for a while. While it starts again (up to about
// two minutes) it answers 502, 503 or 504. Requests then wait and try again instead of failing, and
// a notice is shown (see ServerWakingNotice).
const WAKE_DELAYS = [2000, 3000, 5000, 8000, 10000, 15000, 20000, 25000, 30000, 30000];
let waiting = 0;
const wakeListeners = new Set<() => void>();
function setWaiting(change: number): void {
  waiting += change;
  wakeListeners.forEach((l) => l());
}
export function useServerWaking(): boolean {
  return useSyncExternalStore(
    (cb) => {
      wakeListeners.add(cb);
      return () => {
        wakeListeners.delete(cb);
      };
    },
    () => waiting > 0,
  );
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let response: Response | undefined;
  let waited = false;
  try {
    for (let attempt = 0; ; attempt++) {
      let unreachable = false;
      try {
        response = await fetch(`${API_URL}${path}`, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
        });
      } catch {
        unreachable = true;
      }
      // A 502, 503 or 504 comes from the host while the server starts, before the request reaches
      // it, so it is safe to send again. No answer at all is retried only for reads, and not offline.
      const retry = unreachable ? method === 'GET' && navigator.onLine !== false : [502, 503, 504].includes(response!.status);
      if (!retry || attempt >= WAKE_DELAYS.length) break;
      if (!waited) {
        waited = true;
        setWaiting(1);
      }
      await sleep(WAKE_DELAYS[attempt]);
    }
  } finally {
    if (waited) setWaiting(-1);
  }
  if (!response) throw new ApiError('Cannot reach the server. Check your connection and try again.', 0);

  if (response.status === 204) return undefined as T;
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401 && token && path !== '/auth/login') onAuthLost?.();
    throw new ApiError(messageFrom(data, response.status), response.status);
  }
  return data as T;
}

// ---- Responses from the backend (camelCase, same names as the frontend types) ----

export interface RemoteUser {
  email: string;
  name: string;
  country: string;
  mobile: string;
  dob: string;
  gender: string;
  activeSeconds: number;
  createdAt: string;
}

interface RemoteToken {
  accessToken: string;
  tokenType: string;
  user: RemoteUser;
}

interface RemoteStep {
  id: string;
  number: number;
  title: string;
  objective: string;
  lesson: unknown;
  activity: string;
  instructions: string[];
  expectedOutput: string;
  skills: string[];
  mcq: unknown[];
  tasks: unknown[] | null;
  status: Step['status'];
  completedAt: string | null;
  bookmarked: boolean;
  notes: string;
  mcqStatus: Step['mcqStatus'];
  mcqScore: number | null;
  mcqAttempts: number;
  taskNotes: string[];
  taskScore: number | null;
  taskFeedback: string[];
  taskAttempts: number;
  summary: string | null;
  chat: unknown[];
}

export interface RemoteJourney {
  id: string;
  certificate?: CertificateInfo;
  language?: string | null;
  topic: string;
  description: string;
  difficulty: string;
  bucket: Journey['bucket'] | null;
  track: string | null;
  taskFormat: Journey['taskFormat'] | null;
  certified: boolean;
  finalScore: number | null;
  finalTaskScore: number | null;
  finalTaskNotes: string[];
  finalTaskFeedback: string[];
  finalMcqAttempts: number;
  finalTaskAttempts: number;
  attempt: number;
  previousAttemptId: string | null;
  closed: boolean;
  closedAt: string | null;
  createdAt: string;
  steps: RemoteStep[];
}

interface RemoteReminder {
  id: string;
  title: string;
  at: string;
}

interface RemoteAnswer {
  questionId: string;
  text: string;
  timedOut: boolean;
  evaluation: QuestionEvaluation | null;
}

export interface RemoteInterview {
  id: string;
  config: InterviewConfig;
  questions: InterviewQuestion[];
  answers: RemoteAnswer[];
  progress: { index: number; reviewing: boolean } | null;
  startedAt: string;
  completedAt: string | null;
  abandonedAt: string | null;
  overall: number | null;
  evaluator: 'mock' | 'ai';
}

// ---- Mapping: backend response -> frontend data ----

export function fromRemoteUser(user: RemoteUser): Account {
  return {
    email: user.email,
    name: user.name,
    country: user.country,
    mobile: user.mobile,
    dob: user.dob,
    gender: user.gender,
    createdAt: user.createdAt,
    activeSeconds: user.activeSeconds,
  };
}

function fromRemoteStep(r: RemoteStep): Step {
  return {
    id: r.id,
    number: r.number,
    title: r.title,
    objective: r.objective,
    lesson: r.lesson as Lesson,
    activity: r.activity,
    instructions: r.instructions,
    expectedOutput: r.expectedOutput,
    skills: r.skills,
    status: r.status,
    completedAt: r.completedAt ?? undefined,
    bookmarked: r.bookmarked,
    notes: r.notes,
    mcq: r.mcq as Mcq[],
    mcqStatus: r.mcqStatus,
    mcqScore: r.mcqScore ?? undefined,
    mcqAttempts: r.mcqAttempts,
    tasks: (r.tasks ?? undefined) as LessonTask[] | undefined,
    taskNotes: r.taskNotes,
    taskScore: r.taskScore ?? undefined,
    taskFeedback: r.taskFeedback,
    taskAttempts: r.taskAttempts,
    summary: r.summary ?? undefined,
    chat: r.chat as ChatMessage[],
  };
}

// Journey fields kept only in the browser. finalAttempts is derived from the counts, and
// closed is also read from the browser so an attempt closed before the server stored it stays closed.
export type LocalJourneyFields = Partial<Pick<Journey, 'finalAttempts' | 'closed' | 'closedAt'>>;

export function fromRemoteJourney(r: RemoteJourney, ownerEmail: string, local?: LocalJourneyFields): Journey {
  return {
    id: r.id,
    ownerEmail,
    topic: r.topic,
    description: r.description,
    difficulty: r.difficulty,
    createdAt: r.createdAt,
    steps: [...r.steps].sort((a, b) => a.number - b.number).map(fromRemoteStep),
    certificate: r.certificate,
    language: r.language ?? undefined,
    finalScore: r.finalScore ?? undefined,
    finalTaskNotes: r.finalTaskNotes,
    finalTaskScore: r.finalTaskScore ?? undefined,
    finalTaskFeedback: r.finalTaskFeedback,
    finalMcqAttempts: r.finalMcqAttempts,
    finalTaskAttempts: r.finalTaskAttempts,
    finalAttempts: local?.finalAttempts ?? r.finalMcqAttempts + r.finalTaskAttempts,
    bucket: r.bucket ?? undefined,
    track: r.track ?? undefined,
    certified: r.certified,
    taskFormat: r.taskFormat ?? undefined,
    attempt: r.attempt,
    previousAttemptId: r.previousAttemptId ?? undefined,
    closed: r.closed || local?.closed === true,
    closedAt: r.closedAt ?? local?.closedAt,
  };
}

// The backend stores UTC. The app's date inputs use the device's local time, so convert both ways.
function toLocalInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromRemoteReminder(r: RemoteReminder, ownerEmail: string): Reminder {
  return { id: r.id, ownerEmail, title: r.title, at: toLocalInput(r.at) };
}

export interface RemoteQuestion {
  id: string;
  category: InterviewQuestion['category'];
  difficulty: InterviewQuestion['difficulty'];
  role: InterviewQuestion['role'] | null;
  text: string;
  modelAnswer: string;
}

export function fromRemoteQuestion(r: RemoteQuestion): InterviewQuestion {
  return {
    id: r.id,
    category: r.category,
    difficulty: r.difficulty,
    role: r.role ?? undefined,
    text: r.text,
    modelAnswer: r.modelAnswer,
  };
}

export function fromRemoteInterview(r: RemoteInterview, ownerEmail: string): InterviewRecord {
  const questions = r.questions;
  const byId = new Map(r.answers.map((a) => [a.questionId, a]));
  // The app expects one answer per question, in order, even before the first save.
  const answers: InterviewAnswer[] = questions.map((q) => {
    const saved = byId.get(q.id);
    return {
      questionId: q.id,
      text: saved?.text ?? '',
      timedOut: saved?.timedOut ?? false,
      evaluation: saved?.evaluation ?? undefined,
    };
  });
  return {
    id: r.id,
    ownerEmail,
    config: r.config,
    questions,
    answers,
    startedAt: r.startedAt,
    completedAt: r.completedAt ?? undefined,
    overall: r.overall ?? undefined,
    progress: r.progress ?? undefined,
    abandonedAt: r.abandonedAt ?? undefined,
    evaluator: r.evaluator,
  };
}

// ---- Mapping: frontend data -> backend request ----

export function toRemoteJourneyPayload(j: Journey) {
  return {
    topic: j.topic,
    description: j.description,
    difficulty: j.difficulty,
    bucket: j.bucket ?? null,
    track: j.track ?? null,
    taskFormat: j.taskFormat ?? null,
    certified: j.certified ?? false,
    language: j.language ?? null,
    attempt: j.attempt ?? 1,
    previousAttemptId: j.previousAttemptId ?? null,
    steps: j.steps.map((s) => ({
      number: s.number,
      title: s.title,
      objective: s.objective,
      lesson: s.lesson,
      activity: s.activity,
      instructions: s.instructions,
      expectedOutput: s.expectedOutput,
      skills: s.skills,
      mcq: s.mcq,
      tasks: s.tasks ?? null,
    })),
  };
}

export function toRemoteInterviewPayload(r: InterviewRecord) {
  return {
    config: {
      category: r.config.category,
      categoryLabel: r.config.categoryLabel ?? null,
      difficulty: r.config.difficulty,
      difficultyLabel: r.config.difficultyLabel ?? null,
      role: r.config.role ?? null,
      roleLabel: r.config.roleLabel ?? null,
      // Matches the questions actually found, which can be fewer than requested.
      count: r.questions.length,
      notes: r.config.notes ?? null,
    },
    questions: r.questions.map((q) => ({
      id: q.id,
      text: q.text,
      category: q.category,
      difficulty: q.difficulty,
      role: q.role ?? null,
      modelAnswer: q.modelAnswer ?? '',
    })),
  };
}

// ---- Endpoints ----

export const api = {
  register: (name: string, email: string, password: string) =>
    request<RemoteToken>('POST', '/auth/register', { name, email, password }),
  login: (email: string, password: string) => request<RemoteToken>('POST', '/auth/login', { email, password }),
  me: () => request<RemoteUser>('GET', '/auth/me'),
  updateMe: (patch: Partial<Pick<RemoteUser, 'name' | 'country' | 'mobile' | 'dob' | 'gender'>>) =>
    request<RemoteUser>('PATCH', '/auth/me', patch),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<void>('PUT', '/auth/password', { currentPassword, newPassword }),
  deleteMe: () => request<void>('DELETE', '/auth/me'),
  getPreferences: () => request<StoredPreferences>('GET', '/auth/preferences'),
  putPreferences: (prefs: StoredPreferences) => request<StoredPreferences>('PUT', '/auth/preferences', prefs),
  // Sends the seconds of active use since the last save. Returns the server's running total.
  postActivity: (seconds: number) => request<{ activeSeconds: number }>('POST', '/auth/activity', { seconds }),

  listJourneys: () => request<RemoteJourney[]>('GET', '/journeys'),
  createJourney: (payload: ReturnType<typeof toRemoteJourneyPayload>) => request<RemoteJourney>('POST', '/journeys', payload),
  closeJourney: (journeyId: string) => request<RemoteJourney>('POST', `/journeys/${journeyId}/close`),
  patchStep: (journeyId: string, number: number, body: Record<string, unknown>) =>
    request<unknown>('PATCH', `/journeys/${journeyId}/steps/${number}`, body),
  finalMcq: (journeyId: string, score: number) => request<RemoteJourney>('POST', `/journeys/${journeyId}/final-mcq`, { score }),
  finalTask: (journeyId: string, body: { score: number; notes: string[]; feedback: string[] }) =>
    request<RemoteJourney>('POST', `/journeys/${journeyId}/final-task`, body),

  listReminders: () => request<RemoteReminder[]>('GET', '/reminders'),
  createReminder: (title: string, at: string) => request<RemoteReminder>('POST', '/reminders', { title, at }),
  deleteReminder: (id: string) => request<void>('DELETE', `/reminders/${id}`),

  listInterviews: () => request<RemoteInterview[]>('GET', '/interviews'),
  createInterview: (payload: ReturnType<typeof toRemoteInterviewPayload>) =>
    request<RemoteInterview>('POST', '/interviews', payload),
  patchInterview: (id: string, body: { answers: { questionId: string; text: string; timedOut: boolean }[]; progress: { index: number; reviewing: boolean } }) =>
    request<RemoteInterview>('PATCH', `/interviews/${id}`, body),
  submitInterview: (id: string) => request<RemoteInterview>('POST', `/interviews/${id}/submit`),

  listQuestions: () => request<RemoteQuestion[]>('GET', '/questions'),
  listContent: () => request<ContentPayload>('GET', '/content'),

  aiStatus: () => request<{ enabled: boolean; decisionEnabled: boolean; visionEnabled?: boolean }>('GET', '/ai/status'),
  // Reads an uploaded PDF, Word or text file on the server and returns its text and pictures.
  extractDocument: (body: { name: string; data: string }) =>
    request<{ name: string; text: string; images: string[]; pages: number; truncated: boolean }>('POST', '/files/extract', body),
  // Finds the course passages that best answer a question (the retrieval step of RAG).
  retrieve: (body: { query: string; scopes: string[]; journeyId?: string; step?: number; limit?: number }) =>
    request<{ sources: import('./rag').Source[]; method: string }>('POST', '/ai/retrieve', body),
  aiMentor: (body: { question: string; lessonTitle: string; passages: Record<string, string> }) =>
    request<{ choice: string; probability: number }>('POST', '/ai/mentor', body),
  aiGrade: (body: { taskTitle: string; criteria: string[]; submission: string; format: 'text' | 'code'; runOutput?: string }) =>
    request<{ score: number; criteria: boolean[]; feedback: string }>('POST', '/ai/grade', body),
  aiMessages: (body: { system: string; messages: unknown[]; maxTokens: number }) =>
    request<{ text: string }>('POST', '/ai/messages', body),
};

// Streams an AI answer: onPiece is called with each piece of text as the model writes it.
// Resolves with the whole answer. Pass an AbortSignal to stop early; the text so far is kept.
export async function streamAiMessages(
  body: { system: string; messages: unknown[]; maxTokens: number },
  onPiece: (piece: string) => void,
  signal?: AbortSignal,
): Promise<string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(`${API_URL}/ai/messages/stream`, { method: 'POST', headers, body: JSON.stringify(body), signal });
  } catch (err) {
    if (signal?.aborted) return '';
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0);
  }
  if (!response.ok || !response.body) {
    const data: unknown = await response.json().catch(() => null);
    if (response.status === 401 && token) onAuthLost?.();
    throw new ApiError(messageFrom(data, response.status), response.status);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      const piece = decoder.decode(value, { stream: true });
      if (piece) {
        text += piece;
        onPiece(piece);
      }
    }
  } catch (err) {
    if (!signal?.aborted && !text) throw err;
  }
  return text;
}
