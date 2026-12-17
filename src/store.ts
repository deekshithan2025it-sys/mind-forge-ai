import { useSyncExternalStore } from 'react';
import type { Account, AppState, FontFamilyKey, InterviewRecord, Journey, Settings, Step, UserPreferences } from './types';
import type { StoredPreferences } from './services/api';
import { applyCompletion } from './services/completion';
import { pushJourneyChanges, pushPreferences, scheduleInterviewSave } from './services/sync';

// The screen reads from this store. Journeys, reminders, interviews, preferences and
// language/font settings are saved to the backend as well (see services/sync.ts).
// Settings are also kept in this browser so the page loads with the last values.
const KEY = 'mindforge-ai-v3';

export const DEFAULT_SETTINGS: Settings = { language: 'English', fontSize: 16, fontFamily: 'default' };
export const DEFAULT_PREFERENCES: UserPreferences = { theme: 'light', readAloud: true, voiceSearch: true, largeText: false, readAloudAccent: 'en-US', interviewVoice: true };
export const FONT_FAMILY: Record<FontFamilyKey, string> = {
  default: 'Inter, system-ui, -apple-system, "Segoe UI", sans-serif',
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

// Earlier versions stored passwords in the browser. They are removed on load.
function withoutPassword(account: Account & { password?: string }): Account {
  const { password: _ignored, ...rest } = account;
  return rest;
}

// Saved state is merged with defaults so new preference keys always exist.
function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return EMPTY;
    const saved = JSON.parse(raw) as Partial<AppState>;
    // The redesign is light-first: move saved settings to light once; the user can switch back in Settings.
    if (!localStorage.getItem('mf-light-first') && saved.preferences) {
      saved.preferences = { ...saved.preferences, theme: 'light' };
    }
    localStorage.setItem('mf-light-first', '1');
    return {
      ...EMPTY,
      ...saved,
      accounts: (saved.accounts ?? []).map(withoutPassword),
      // Signed out (or opened for the first time): English, normal text and the default display.
      settings: saved.session ? { ...DEFAULT_SETTINGS, ...saved.settings } : DEFAULT_SETTINGS,
      preferences: saved.session ? { ...DEFAULT_PREFERENCES, ...saved.preferences } : DEFAULT_PREFERENCES,
    };
  } catch {
    return EMPTY;
  }
}

let state: AppState = load();
const listeners = new Set<() => void>();

// The browser copy is a cache: the server keeps everything. Uploaded task evidence (pictures and
// documents) can be large, so if the full copy does not fit in local storage it is saved without it.
function saveLocally(s: AppState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    try {
      localStorage.setItem(KEY, JSON.stringify(s, (key, value) => (key === 'taskNotes' || key === 'finalTaskNotes' ? [] : value)));
    } catch {
      // Storage is full or blocked; the app keeps working from memory and the server.
    }
  }
}

export function setState(update: (s: AppState) => AppState) {
  state = update(state);
  saveLocally(state);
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

export function currentSession(): string | null {
  return state.session;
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
  const updated = state.interviews.find((r) => r.id === id);
  if (updated) scheduleInterviewSave(updated);
}

export function updateJourney(journeyId: string, fn: (j: Journey) => Journey) {
  const before = state.journeys.find((j) => j.id === journeyId);
  setState((s) => ({ ...s, journeys: s.journeys.map((j) => (j.id === journeyId ? fn(j) : j)) }));
  const after = state.journeys.find((j) => j.id === journeyId);
  if (before && after && before !== after) pushJourneyChanges(before, after);
}

export function updateStep(journeyId: string, index: number, fn: (s: Step) => Step) {
  updateJourney(journeyId, (j) => ({ ...j, steps: j.steps.map((st, i) => (i === index ? applyCompletion(fn(st)) : st)) }));
}

// The backend keeps one preferences object, so language and font settings are sent with the display preferences.
function storedPreferences(s: AppState): StoredPreferences {
  return { ...s.preferences, language: s.settings.language, fontSize: s.settings.fontSize, fontFamily: s.settings.fontFamily };
}

export function setPreferences(patch: Partial<UserPreferences>) {
  setState((s) => ({ ...s, preferences: { ...s.preferences, ...patch } }));
  pushPreferences(storedPreferences(state));
}

export function setSettings(patch: Partial<Settings>) {
  setState((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
  pushPreferences(storedPreferences(state));
}

export function getState(): AppState {
  return state;
}

// Finds a journey by id, but only if it belongs to the signed-in account.
export function myJourney(s: AppState, id: string | undefined): Journey | undefined {
  return s.journeys.find((j) => j.id === id && j.ownerEmail === s.session);
}
