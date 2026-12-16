import type { InterviewQuestion } from '../../types';
import { CATEGORY_LABEL, DIFFICULTY_LABEL, ROLE_LABEL } from '../../services/interview';

export function QuestionCard({ question, number, total }: { question: InterviewQuestion; number: number; total: number }) {
  return (
    <div key={question.id} className="card page-enter relative space-y-4 overflow-hidden !p-6">
      <span aria-hidden="true" className="pointer-events-none absolute right-5 top-2 font-display text-[6rem] font-semibold leading-none text-fg/[0.05]">{number}</span>
      <div className="relative flex flex-wrap gap-2">
        <span className="chip-accent">{CATEGORY_LABEL[question.category]}</span>
        <span className="chip">{DIFFICULTY_LABEL[question.difficulty]}</span>
        {question.role && <span className="chip">{ROLE_LABEL[question.role]}</span>}
      </div>
      <p className="relative text-[11px] font-bold uppercase tracking-[0.16em] text-accent">Question {number} of {total}</p>
      <h2 className="relative font-display text-2xl font-semibold leading-snug text-fg">{question.text}</h2>
    </div>
  );
}
