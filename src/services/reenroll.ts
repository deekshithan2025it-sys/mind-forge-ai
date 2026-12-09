import type { Journey, Step } from '../types';
import { uid } from './simulatedAI';

// Starts a fresh attempt at the same course. Lesson content is kept; progress,
// marks, notes and chats are reset. The closed attempt remains in History.
function resetStep(st: Step): Step {
  return {
    ...st,
    id: uid(),
    status: 'pending',
    completedAt: undefined,
    mcqStatus: 'not_attempted',
    mcqScore: undefined,
    mcqAttempts: 0,
    taskNotes: [],
    taskScore: undefined,
    taskFeedback: undefined,
    taskAttempts: 0,
    summary: undefined,
    chat: [],
  };
}

export function reenroll(journey: Journey): Journey {
  return {
    ...journey,
    id: uid(),
    steps: journey.steps.map(resetStep),
    finalScore: undefined,
    finalTaskScore: undefined,
    finalTaskNotes: undefined,
    finalTaskFeedback: undefined,
    finalAttempts: 0,
    finalMcqAttempts: 0,
    finalTaskAttempts: 0,
    attempt: (journey.attempt ?? 1) + 1,
    previousAttemptId: journey.id,
    closed: false,
    closedAt: undefined,
    createdAt: new Date().toISOString(),
  };
}
