import { uid } from '../simulatedAI';
import { questionBankLoaded, questionPool } from './questionBank';
import { mockEvaluator, type AnswerEvaluator } from './evaluator';
import { submitRemoteInterview } from '../sync';
import { aiEnabled, decisionModelEnabled } from '../llm';

// Shown wherever a score or feedback appears, so it is always clear how the answers were marked.
export const EVALUATION_LABEL = 'Mock Evaluation – Not AI Generated';
export const AI_EVALUATION_LABEL = 'AI Evaluation';
export const IRRELEVANT_MESSAGE = 'Your answer is irrelevant.';

export function evaluationLabel(evaluator: 'mock' | 'ai'): string {
  return evaluator === 'ai' ? AI_EVALUATION_LABEL : EVALUATION_LABEL;
}

// Whether the server can mark interview answers with AI. The backend decides for each submission,
// and falls back to the mock scorer if the AI cannot mark every answer.
export function aiMarkingAvailable(): boolean {
  return aiEnabled() || decisionModelEnabled();
}

// Used only until the backend has marked the answers; the record then keeps the backend's evaluator.
const evaluator: AnswerEvaluator = mockEvaluator;
import type {
  InterviewAnswer,
  InterviewCategory,
  InterviewConfig,
  InterviewDifficulty,
  InterviewRecord,
  InterviewRole,
} from '../../types';

// Single entry point for the interview feature. Pages call only these functions.
// Answers are marked on the server (never with a key in the browser).

export const QUESTION_SECONDS = 120;

export const CATEGORY_LABEL: Record<InterviewCategory, string> = {
  technical: 'Technical Interview',
  hr: 'HR Interview',
  behavioral: 'Behavioral Interview',
  general: 'General Interview',
};

export const DIFFICULTY_LABEL: Record<InterviewDifficulty, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};

export const ROLE_LABEL: Record<InterviewRole, string> = {
  python: 'Python Developer',
  java: 'Java Developer',
  frontend: 'Frontend Developer',
  backend: 'Backend Developer',
  fullstack: 'Full Stack Developer',
  aiml: 'AI/ML Engineer',
  data: 'Data Analyst',
};

// Labels for a stored config. Older records have no custom labels, so presets are used.
export const categoryText = (c: InterviewConfig) => c.categoryLabel ?? CATEGORY_LABEL[c.category];
export const difficultyText = (c: InterviewConfig) => c.difficultyLabel ?? DIFFICULTY_LABEL[c.difficulty];
export const roleText = (c: InterviewConfig): string | null => c.roleLabel ?? (c.role ? ROLE_LABEL[c.role] : null);

// General study guidance, not generated from the answers.
export const ROLE_TOPICS: Record<InterviewRole, string[]> = {
  python: ['Python data structures and comprehensions', 'Decorators, generators and context managers', 'Testing with pytest', 'Virtual environments and packaging'],
  java: ['Object-oriented design and interfaces', 'Collections and generics', 'Concurrency basics', 'Exception handling and testing with JUnit'],
  frontend: ['HTML semantics and accessibility', 'CSS layout with Flexbox and Grid', 'JavaScript and the DOM', 'React state and component design'],
  backend: ['REST API design and HTTP status codes', 'Database design and queries', 'Authentication and security basics', 'Caching and performance'],
  fullstack: ['Connecting the front end to the back end', 'Authentication across the stack', 'Database design', 'Deployment and environments'],
  aiml: ['Supervised learning and evaluation metrics', 'Overfitting and regularisation', 'Data preparation', 'Model deployment and monitoring'],
  data: ['SQL joins and aggregation', 'Descriptive statistics', 'Data cleaning', 'Dashboards and communicating insight'],
};

export const CATEGORY_NEXT_STEPS: Record<InterviewCategory, string[]> = {
  technical: ['Practise explaining trade-offs out loud', 'Build one small project and document your decisions'],
  hr: ['Prepare short, structured answers about your goals', 'Research the company and role before the interview'],
  behavioral: ['Write three stories using the STAR method (Situation, Task, Action, Result)', 'Practise each story in under two minutes'],
  general: ['Read recent news in your target field', 'Practise explaining your work to a non-expert'],
};

// askedIds: questions this student has already seen, which are used last.
export function buildInterview(config: InterviewConfig, ownerEmail: string, askedIds: ReadonlySet<string> = new Set()): InterviewRecord {
  if (!questionBankLoaded()) throw new Error('The question bank could not be loaded. Check your connection and try again.');
  const questions = questionPool(config.category, config.difficulty, config.role, askedIds).slice(0, config.count);
  return {
    id: uid(),
    ownerEmail,
    config,
    questions,
    answers: questions.map((q) => ({ questionId: q.id, text: '', timedOut: false })),
    startedAt: new Date().toISOString(),
    evaluator: evaluator.kind,
  };
}

// Saves the answers and asks the backend to evaluate them: with AI when it is set up,
// otherwise with the mock scorer (backend/app/services/evaluation.py).
export function submitInterview(record: InterviewRecord): Promise<{ answers: InterviewAnswer[]; overall: number; evaluator: 'mock' | 'ai' }> {
  return submitRemoteInterview(record);
}

export interface InterviewSummary {
  answered: number;
  strengths: string[];
  improvements: string[];
  weakest: { number: number; text: string; overall: number }[];
  topics: string[];
  nextSteps: string[];
}

const unique = (items: string[]) => Array.from(new Set(items));

export function summarise(record: InterviewRecord): InterviewSummary {
  const scored = record.answers
    .map((a, i) => ({ number: i + 1, text: record.questions[i].text, evaluation: a.evaluation }))
    .filter((x): x is { number: number; text: string; evaluation: NonNullable<typeof x.evaluation> } => Boolean(x.evaluation));

  return {
    answered: record.answers.filter((a) => a.text.trim()).length,
    strengths: unique(scored.flatMap((x) => x.evaluation.strengths)).slice(0, 5),
    improvements: unique([...scored.flatMap((x) => x.evaluation.missingConcepts), ...scored.flatMap((x) => x.evaluation.suggestions)]).slice(0, 6),
    weakest: [...scored].sort((a, b) => a.evaluation.overall - b.evaluation.overall).slice(0, 3).map((x) => ({ number: x.number, text: x.text, overall: x.evaluation.overall })),
    topics: record.config.role ? ROLE_TOPICS[record.config.role] : [],
    nextSteps: CATEGORY_NEXT_STEPS[record.config.category],
  };
}
