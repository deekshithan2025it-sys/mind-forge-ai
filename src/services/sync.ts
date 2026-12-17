import { useSyncExternalStore } from 'react';
import {
  api,
  ApiError,
  fromRemoteInterview,
  fromRemoteJourney,
  fromRemoteReminder,
  hasToken,
  toRemoteInterviewPayload,
  toRemoteJourneyPayload,
  type LocalJourneyFields,
  type StoredPreferences,
} from './api';
import type { InterviewAnswer, InterviewRecord, Journey, Reminder, Step } from '../types';

// Writes the app makes to the backend. The store updates the screen at once; these
// calls then save the change. A failure is shown in the app shell as a message.

// ---- Error banner ----

let syncError: string | null = null;
const errorListeners = new Set<() => void>();

function setSyncError(message: string | null) {
  syncError = message;
  errorListeners.forEach((l) => l());
}

export function reportSyncError(message: string): void {
  setSyncError(message);
}

export function clearSyncError(): void {
  setSyncError(null);
}

export function useSyncError(): string | null {
  return useSyncExternalStore(
    (cb) => {
      errorListeners.add(cb);
      return () => {
        errorListeners.delete(cb);
      };
    },
    () => syncError,
  );
}

function failed(action: string, err: unknown): void {
  // A lost sign-in is handled by signing out, so no save error is shown for it.
  if (err instanceof ApiError && (err.status === 401 || err.status === 403)) return;
  if (!hasToken()) return;
  setSyncError(err instanceof ApiError && err.status !== 0 ? `${action} ${err.message}` : `${action} Check your connection and try again.`);
}

// ---- Lessons ----

// Only these fields are sent. The others are derived locally or not stored yet.
function stepChanges(before: Step, after: Step): Record<string, unknown> {
  const patch: Record<string, unknown> = {};
  const changed = (key: keyof Step) => JSON.stringify(before[key]) !== JSON.stringify(after[key]);

  for (const key of ['status', 'bookmarked', 'notes', 'summary', 'chat', 'mcqStatus', 'mcqScore', 'taskNotes', 'taskScore', 'taskFeedback'] as const) {
    if (changed(key)) patch[key] = after[key] ?? null;
  }
  // The backend counts an attempt each time a score is sent, so send the score again when attempts change.
  if (changed('mcqAttempts') && after.mcqScore !== undefined) patch.mcqScore = after.mcqScore;
  if (changed('taskAttempts') && after.taskScore !== undefined) {
    patch.taskScore = after.taskScore;
    patch.taskNotes = after.taskNotes ?? [];
    patch.taskFeedback = after.taskFeedback ?? [];
  }
  return patch;
}

// Compares two versions of a journey and sends whatever changed.
export function pushJourneyChanges(before: Journey, after: Journey): void {
  const id = after.id;

  after.steps.forEach((step, i) => {
    const previous = before.steps[i];
    if (!previous) return;
    const patch = stepChanges(previous, step);
    if (Object.keys(patch).length === 0) return;
    api.patchStep(id, step.number, patch).catch((err) => failed('Could not save this lesson.', err));
  });

  if ((before.finalScore !== after.finalScore || before.finalMcqAttempts !== after.finalMcqAttempts) && after.finalScore !== undefined) {
    api.finalMcq(id, after.finalScore).catch((err) => failed('Could not save your final MCQ marks.', err));
  }

  const taskChanged =
    before.finalTaskScore !== after.finalTaskScore ||
    before.finalTaskAttempts !== after.finalTaskAttempts ||
    JSON.stringify(before.finalTaskNotes) !== JSON.stringify(after.finalTaskNotes) ||
    JSON.stringify(before.finalTaskFeedback) !== JSON.stringify(after.finalTaskFeedback);
  if (taskChanged && after.finalTaskScore !== undefined) {
    api
      .finalTask(id, { score: after.finalTaskScore, notes: after.finalTaskNotes ?? [], feedback: after.finalTaskFeedback ?? [] })
      .catch((err) => failed('Could not save your final task marks.', err));
  }

  // Finishing an attempt is one-way. The server records the time it was closed.
  if (!before.closed && after.closed) {
    api.closeJourney(id).catch((err) => failed('Could not close this attempt.', err));
  }
}

// Saves a new journey. Returns it with the id the server assigned.
export async function createRemoteJourney(local: Journey): Promise<Journey> {
  const remote = await api.createJourney(toRemoteJourneyPayload(local));
  const extras: LocalJourneyFields = { finalAttempts: local.finalAttempts };
  return fromRemoteJourney(remote, local.ownerEmail ?? '', extras);
}

// ---- Reminders ----

export async function createRemoteReminder(ownerEmail: string, title: string, at: string): Promise<Reminder> {
  // The date input has no time zone, so it is read as local time and sent as UTC.
  const remote = await api.createReminder(title, new Date(at).toISOString());
  return fromRemoteReminder(remote, ownerEmail);
}

export async function deleteRemoteReminder(id: string): Promise<void> {
  await api.deleteReminder(id);
}

// ---- Mock interview ----

const SAVE_DELAY_MS = 600;
const pendingSaves = new Map<string, number>();

async function saveInterview(record: InterviewRecord): Promise<void> {
  await api.patchInterview(record.id, {
    answers: record.answers.map((a) => ({ questionId: a.questionId, text: a.text, timedOut: a.timedOut })),
    progress: record.progress ?? { index: 0, reviewing: false },
  });
}

// Typing sends one save after the student pauses, not one request per key.
export function scheduleInterviewSave(record: InterviewRecord): void {
  if (record.completedAt) return;
  const existing = pendingSaves.get(record.id);
  if (existing !== undefined) window.clearTimeout(existing);
  const timer = window.setTimeout(() => {
    pendingSaves.delete(record.id);
    saveInterview(record).catch((err) => failed('Your interview answers could not be saved.', err));
  }, SAVE_DELAY_MS);
  pendingSaves.set(record.id, timer);
}

export async function flushInterview(record: InterviewRecord): Promise<void> {
  const existing = pendingSaves.get(record.id);
  if (existing !== undefined) {
    window.clearTimeout(existing);
    pendingSaves.delete(record.id);
  }
  await saveInterview(record);
}

export async function createRemoteInterview(record: InterviewRecord): Promise<InterviewRecord> {
  const remote = await api.createInterview(toRemoteInterviewPayload(record));
  return fromRemoteInterview(remote, record.ownerEmail);
}

// Saves the latest answers, then asks the server to evaluate and complete the interview.
export async function submitRemoteInterview(record: InterviewRecord): Promise<{ answers: InterviewAnswer[]; overall: number; evaluator: 'mock' | 'ai' }> {
  await flushInterview(record);
  const remote = await api.submitInterview(record.id);
  const answers = remote.answers.map((a) => ({
    questionId: a.questionId,
    text: a.text,
    timedOut: a.timedOut,
    evaluation: a.evaluation ?? undefined,
  }));
  return { answers, overall: remote.overall ?? 0, evaluator: remote.evaluator };
}

// ---- Preferences ----

// Saves display, language and font preferences. Skipped when signed out, so no failed request is sent.
export function pushPreferences(prefs: StoredPreferences): void {
  if (!hasToken()) return;
  api.putPreferences(prefs).catch((err) => failed('Your preferences could not be saved.', err));
}

// ---- Active time ----

// Adds the seconds of active use. Returns the server's total, or null if the save failed.
export async function pushActivity(seconds: number): Promise<number | null> {
  // Signed out (or the sign-in expired): there is nobody to save the time for.
  if (!hasToken()) return null;
  try {
    const result = await api.postActivity(seconds);
    return result.activeSeconds;
  } catch (err) {
    failed('Your active time could not be saved.', err);
    return null;
  }
}
