import type { InterviewQuestion } from '../../types';
import { CATEGORY_LABEL, DIFFICULTY_LABEL, ROLE_LABEL } from '../../services/interview';

export function QuestionCard({ question, number, total }: { question: InterviewQuestion; number: number; total: number }) {
  return (
    <div className="card space-y-3">
      <div className="flex flex-wrap gap-2 text-xs">
        <span className="rounded-full bg-purple-500/15 px-2 py-0.5 text-purple-300">{CATEGORY_LABEL[question.category]}</span>
        <span className="rounded-full bg-white/10 px-2 py-0.5 text-slate-300">{DIFFICULTY_LABEL[question.difficulty]}</span>
        {question.role && <span className="rounded-full bg-white/10 px-2 py-0.5 text-slate-300">{ROLE_LABEL[question.role]}</span>}
      </div>
      <p className="text-xs text-pink-300">Question {number} of {total}</p>
      <h2 className="text-xl font-semibold leading-snug text-white">{question.text}</h2>
    </div>
  );
}
