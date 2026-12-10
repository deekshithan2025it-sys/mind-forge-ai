import type { InterviewQuestion } from '../../types';
import { CATEGORY_LABEL, DIFFICULTY_LABEL, ROLE_LABEL } from '../../services/interview';

export function QuestionCard({ question, number, total }: { question: InterviewQuestion; number: number; total: number }) {
  return (
    <div className="card space-y-3">
      <div className="flex flex-wrap gap-2 text-xs">
        <span className="rounded-full bg-accent/15 px-2 py-0.5 text-accent">{CATEGORY_LABEL[question.category]}</span>
        <span className="rounded-full bg-surface-2 px-2 py-0.5 text-fg-muted">{DIFFICULTY_LABEL[question.difficulty]}</span>
        {question.role && <span className="rounded-full bg-surface-2 px-2 py-0.5 text-fg-muted">{ROLE_LABEL[question.role]}</span>}
      </div>
      <p className="text-xs text-accent">Question {number} of {total}</p>
      <h2 className="text-xl font-semibold leading-snug text-fg">{question.text}</h2>
    </div>
  );
}
