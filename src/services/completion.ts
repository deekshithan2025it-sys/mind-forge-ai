import { marksOf } from './marks';
import type { Journey, Step } from '../types';

export const LESSON_MAX = 15;   // 5 MCQ + 10 tasks
export const FINAL_MCQ_MAX = 20;
export const FINAL_TASK_MAX = 30;
export const FINAL_MAX = FINAL_MCQ_MAX + FINAL_TASK_MAX; // 50
export const MAX_SUBMISSIONS = 2; // one submission plus one resubmission

// A lesson is complete only after BOTH its MCQ and its tasks have been submitted.
export function applyCompletion(step: Step): Step {
  const assessed = step.mcqScore !== undefined && step.taskScore !== undefined;
  if (assessed) {
    return { ...step, status: 'completed', completedAt: step.completedAt ?? new Date().toISOString() };
  }
  return { ...step, status: step.status === 'completed' ? 'in_progress' : step.status, completedAt: undefined };
}

export const canResubmit = (attempts: number | undefined) => (attempts ?? 0) < MAX_SUBMISSIONS;

export function finalTotal(journey: Journey): number {
  return (journey.finalScore ?? 0) + (journey.finalTaskScore ?? 0);
}

export function finalTaken(journey: Journey): boolean {
  return journey.finalScore !== undefined && journey.finalTaskScore !== undefined;
}

// Every lesson and the final assessment have been submitted, whether or not a certificate is earned.
export function journeyCompleted(journey: Journey): boolean {
  return journey.steps.every((s) => s.status === 'completed') && finalTaken(journey);
}

export function journeyMarks(journey: Journey) {
  const lessons = journey.steps.reduce((sum, st) => sum + marksOf(st).total, 0);
  const total = lessons + finalTotal(journey);
  const max = journey.steps.length * LESSON_MAX + FINAL_MAX;
  return { total, max, pct: max ? Math.round((total / max) * 100) : 0 };
}

export function journeyProgress(journey: Journey) {
  const done = journey.steps.filter((s) => s.status === 'completed').length + (finalTaken(journey) ? 1 : 0);
  const count = journey.steps.length + 1;
  return { done, count, pct: Math.round((done / count) * 100) };
}

// Minimum overall percentage for a certificate (50% or more): the lowest grade (D) on the backend's scale.
export const CERTIFICATE_THRESHOLD = 50;

// Certificates are only for certified tracks, and need every lesson done, the final taken, and at
// least 50% of the total marks. This mirrors app/services/certificates.py exactly (whole-number
// comparison, no rounding) so counts across the app agree with the backend. The grade itself is
// never calculated here: it always comes from the backend (journey.certificate.grade).
export function journeyCertificateEligible(journey: Journey): boolean {
  if (journey.certified === false) return false;
  const m = journeyMarks(journey);
  return journeyCompleted(journey) && m.max > 0 && m.total * 100 >= CERTIFICATE_THRESHOLD * m.max;
}

// True when the final has been submitted but the journey does not qualify.
export function finalReadyToFinish(journey: Journey): boolean {
  return finalTaken(journey) && !journeyCertificateEligible(journey) && journey.closed !== true;
}

export function journeyBadge(journey: Journey): string {
  return journey.certified === false ? 'Knowledge track, no certificate' : 'Certified track';
}
