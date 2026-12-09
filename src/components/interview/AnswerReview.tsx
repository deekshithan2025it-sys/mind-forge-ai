import type { InterviewAnswer, InterviewQuestion } from '../../types';
import { ScoreBar } from './ScoreBar';
import { MockBadge } from './MockBadge';

function Notes({ title, items, empty }: { title: string; items: string[]; empty: string }) {
  return (
    <div>
      <h4 className="mb-1 text-sm font-medium text-white">{title}</h4>
      {items.length === 0 ? (
        <p className="text-sm text-slate-500">{empty}</p>
      ) : (
        <ul className="list-disc space-y-1 pl-5 text-sm text-slate-300">
          {items.map((item) => <li key={item}>{item}</li>)}
        </ul>
      )}
    </div>
  );
}

// Full detail for one answer: the answer as given, its scores and the feedback.
export function AnswerReview({ number, question, answer }: { number: number; question: InterviewQuestion; answer: InterviewAnswer }) {
  const e = answer.evaluation;
  return (
    <div className="space-y-4">
      <div>
        <p className="text-xs text-pink-300">Question {number}</p>
        <p className="font-medium text-white">{question.text}</p>
      </div>

      <div className="whitespace-pre-wrap rounded-xl bg-black/30 p-3 text-sm text-slate-300">
        {answer.text.trim() || 'No answer was given.'}
      </div>
      {answer.timedOut && <p className="text-xs text-amber-300">The time for this question ran out before you moved on.</p>}

      {e && (
        <>
          <MockBadge />
          <div className="space-y-2">
            <ScoreBar label="Answer relevance" score={e.relevance} />
            <ScoreBar label="Technical accuracy" score={e.accuracy} />
            <ScoreBar label="Completeness" score={e.completeness} />
            <ScoreBar label="Communication and clarity" score={e.clarity} />
            <ScoreBar label="Overall" score={e.overall} />
          </div>
          <Notes title="Strengths" items={e.strengths} empty="None identified by the mock evaluation." />
          <Notes title="Missing concepts" items={e.missingConcepts} empty="None identified by the mock evaluation." />
          <Notes title="Suggestions for improvement" items={e.suggestions} empty="None." />
          <div className="rounded-xl bg-black/30 p-3">
            <h4 className="mb-1 text-sm font-medium text-white">Example of a stronger answer</h4>
            <p className="text-sm text-slate-300">{e.strongerExample}</p>
            <p className="mt-2 text-xs text-slate-500">Reference answer from the mock question bank.</p>
          </div>
        </>
      )}
    </div>
  );
}
