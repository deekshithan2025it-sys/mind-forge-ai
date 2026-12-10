import { useSyncExternalStore } from 'react';
import type { AppState, FontFamilyKey, InterviewRecord, Journey, Settings, Step, UserPreferences } from './types';
import { applyCompletion } from './services/completion';

// Central state store backed by localStorage. Replace persistence with
// FastAPI/MySQL calls later without changing the pages.
const KEY = 'mindforge-ai-v3';

export const DEFAULT_SETTINGS: Settings = { language: 'English', fontSize: 16, fontFamily: 'default' };
export const DEFAULT_PREFERENCES: UserPreferences = { theme: 'dark', readAloud: true, voiceSearch: true, largeText: false, readAloudAccent: 'en-US', interviewVoice: true };
export const FONT_FAMILY: Record<FontFamilyKey, string> = {
  default: 'Inter, system-ui, -apple-system, Segoe UI, sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
  palatino: '"Palatino Linotype", Palatino, "Book Antiqua", serif',
  verdana: 'Verdana, Geneva, sans-serif',
  trebuchet: '"Trebuchet MS", Helvetica, sans-serif',
  arial: 'Arial, Helvetica, sans-serif',
  mono: 'Consolas, ui-monospace, Menlo, monospace',
  courier: '"Courier New", Courier, monospace',
};

const EMPTY: AppState = {
  session: null,
  accounts: [],
  journeys: [],
  reminders: [],
  interviews: [],
  settings: DEFAULT_SETTINGS,
  preferences: DEFAULT_PREFERENCES,
};

// Saved state is merged with defaults so new preference keys always exist.
function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return EMPTY;
    const saved = JSON.parse(raw) as Partial<AppState>;
    return {
      ...EMPTY,
      ...saved,
      settings: { ...DEFAULT_SETTINGS, ...saved.settings },
      preferences: { ...DEFAULT_PREFERENCES, ...saved.preferences },
    };
  } catch {
    return EMPTY;
  }
}

let state: AppState = load();
const listeners = new Set<() => void>();

export function setState(update: (s: AppState) => AppState) {
  state = update(state);
  localStorage.setItem(KEY, JSON.stringify(state));
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function useAppState(): AppState {
  return useSyncExternalStore(subscribe, () => state);
}

export function currentAccount(s: AppState) {
  return s.accounts.find((a) => a.email === s.session) ?? null;
}

export function myJourneys(s: AppState): Journey[] {
  return s.journeys.filter((j) => j.ownerEmail === s.session);
}

export function myStepsWith(s: AppState): { journey: Journey; step: Step }[] {
  return myJourneys(s).flatMap((journey) => journey.steps.map((step) => ({ journey, step })));
}

export function myInterviews(s: AppState): InterviewRecord[] {
  return s.interviews
    .filter((r) => r.ownerEmail === s.session && !r.abandonedAt)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}

// Question ids this student has been asked, including in abandoned interviews.
export function askedQuestionIds(s: AppState): Set<string> {
  return new Set(s.interviews.filter((r) => r.ownerEmail === s.session).flatMap((r) => r.questions.map((q) => q.id)));
}

export function updateInterview(id: string, fn: (r: InterviewRecord) => InterviewRecord) {
  setState((s) => ({ ...s, interviews: s.interviews.map((r) => (r.id === id ? fn(r) : r)) }));
}

export function updateJourney(journeyId: string, fn: (j: Journey) => Journey) {
  setState((s) => ({ ...s, journeys: s.journeys.map((j) => (j.id === journeyId ? fn(j) : j)) }));
}

export function updateStep(journeyId: string, index: number, fn: (s: Step) => Step) {
  updateJourney(journeyId, (j) => ({ ...j, steps: j.steps.map((st, i) => (i === index ? applyCompletion(fn(st)) : st)) }));
}

// Finds a journey by id, but only if it belongs to the signed-in account.
export function myJourney(s: AppState, id: string | undefined): Journey | undefined {
  return s.journeys.find((j) => j.id === id && j.ownerEmail === s.session);
}
