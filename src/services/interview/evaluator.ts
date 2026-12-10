import type { InterviewQuestion, QuestionEvaluation } from '../../types';

// MOCK EVALUATOR. It does not read the meaning of an answer. It measures only the
// length and sentence structure, so the scores are placeholders for testing the layout.
// Real scores must come from an AI evaluation service (see services/interview/index.ts).

// Every evaluator returns the same shape. A real AI evaluator will implement this too,
// called through the backend, so the pages never need to change.
export interface AnswerEvaluator {
  kind: 'mock' | 'ai';
  evaluate(question: InterviewQuestion, answer: string): Promise<QuestionEvaluation>;
}

const clamp = (n: number) => Math.max(0, Math.min(10, Math.round(n)));

export function mockEvaluate(question: InterviewQuestion, answer: string): QuestionEvaluation {
  const technical = question.category === 'technical';
  const words = answer.trim().split(/\s+/).filter(Boolean).length;

  if (words === 0) {
    return {
      relevance: 0,
      accuracy: technical ? 0 : null,
      completeness: 0,
      clarity: 0,
      overall: 0,
      strengths: [],
      missingConcepts: [],
      suggestions: ['Write an answer, even a short one. Structure it as a point, a reason and an example.'],
      strongerExample: question.modelAnswer,
    };
  }

  const sentences = Math.max(1, answer.split(/[.!?]+/).filter((s) => s.trim()).length);
  const wordsPerSentence = words / sentences;
  const relevance = clamp(words / 12);
  const completeness = clamp(words / 15);
  const clarity = wordsPerSentence >= 8 && wordsPerSentence <= 25 ? 7 : 4;
  const accuracy = technical ? Math.max(1, clamp(words / 12 - 1)) : null;
  const parts = [relevance, completeness, clarity, ...(accuracy === null ? [] : [accuracy])];
  const overall = clamp(parts.reduce((sum, p) => sum + p, 0) / parts.length);

  return {
    relevance,
    accuracy,
    completeness,
    clarity,
    overall,
    strengths: [],
    missingConcepts: [],
    suggestions: ['Compare your answer with the example answer below.'],
    strongerExample: question.modelAnswer,
  };
}

export const mockEvaluator: AnswerEvaluator = {
  kind: 'mock',
  evaluate: async (question, answer) => mockEvaluate(question, answer),
};
