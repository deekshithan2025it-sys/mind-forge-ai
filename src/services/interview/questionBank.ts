import type { InterviewCategory, InterviewDifficulty, InterviewQuestion, InterviewRole } from '../../types';

// The question bank lives in the database and is served by GET /questions. It is loaded
// once after sign-in. This file only chooses which questions to ask and in what order.

export const MOCK_CONTENT_NOTE = 'Questions and model answers come from the question bank in the database.';

const LEVELS: InterviewDifficulty[] = ['beginner', 'intermediate', 'advanced'];

let bank: InterviewQuestion[] = [];

export function setQuestionBank(questions: InterviewQuestion[]): void {
  bank = questions;
}

export function questionBankLoaded(): boolean {
  return bank.length > 0;
}

export function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// A role question applies only to a technical interview for that role. Other questions
// apply to every role in their category.
function appliesTo(q: InterviewQuestion, category: InterviewCategory, role: InterviewRole | null): boolean {
  if (q.role) return category === 'technical' && role === q.role;
  return q.category === category;
}

// Candidate questions in the order they should be used. The chosen level comes first,
// then the other levels as a fallback, so every count (5, 10 or 15) can be filled.
// Within each level, role-specific and shared questions are shuffled together.
// Order of use: questions not yet asked at the chosen level, then not yet asked at
// other levels, then repeats at the chosen level, then other repeats. A repeat happens
// only once the student has been asked everything available. Order within each
// group is random.
export function questionPool(
  category: InterviewCategory,
  difficulty: InterviewDifficulty,
  role: InterviewRole | null,
  asked: ReadonlySet<string> = new Set(),
): InterviewQuestion[] {
  const candidates = LEVELS.flatMap((level) => bank.filter((q) => q.difficulty === level && appliesTo(q, category, role)));
  const rank = (q: InterviewQuestion) => (asked.has(q.id) ? 2 : 0) + (q.difficulty === difficulty ? 0 : 1);
  return shuffle(candidates)
    .map((q, i) => ({ q, i, r: rank(q) }))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map((x) => x.q);
}
