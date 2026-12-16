import type { InterviewAnswer, InterviewQuestion } from '../../types';
import { ScoreBar } from './ScoreBar';
import { AlertTriangle } from 'lucide-react';
import { EvaluationBadge } from './MockBadge';
import { IRRELEVANT_MESSAGE } from '../../services/interview';
import { AskAi } from '../AskAi';

const FEEDBACK_SYSTEM = `You are Nova, the interview coach in MindForge AI. The learner finished a practice interview and asks you to explain the feedback on one answer. Explain what the scores mean for this answer, what an interviewer would have wanted to hear and why, which missing points matter most, and how to restructure the answer (for example with a clear opening, a concrete example and a short summary). Use the retrieved question-bank sources. Be specific, fair and encouraging. Under 250 words, in Markdown.`;

const FOLLOW_UP_SYSTEM = `You are Nova, acting as the interviewer in a MindForge AI practice interview. Based on the candidate's answer, ask the follow-up questions a real interviewer would ask next: two probing questions that dig into a weak or vague point, or test depth on what they said. For each, add one line on what a strong answer should cover. Do not answer the questions. Under 180 words, in Markdown.`;

function interviewContext(question: InterviewQuestion, answer: InterviewAnswer): string {
  const e = answer.evaluation;
  return `Interview question (${question.category}, ${question.difficulty}): ${question.text}
Reference answer from the question bank: ${question.modelAnswer}
Candidate's answer: ${answer.text.trim().slice(0, 4000) || '(no answer)'}${answer.timedOut ? '\n(The candidate ran out of time.)' : ''}${
    e
      ? `\nScores out of 10: relevance ${e.relevance}, accuracy ${e.accuracy ?? 'n/a'}, completeness ${e.completeness}, clarity ${e.clarity}, overall ${e.overall}.${e.irrelevant ? ' The answer was judged irrelevant.' : ''}
Strengths: ${e.strengths.join('; ') || 'none'}
Missing concepts: ${e.missingConcepts.join('; ') || 'none'}
Suggestions: ${e.suggestions.join('; ') || 'none'}`
      : ''
  }`;
}

function Notes({ title, items, empty }: { title: string; items: string[]; empty: string }) {
  return (
    <div>
      <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-fg-subtle">{title}</h4>
      {items.length === 0 ? (
        <p className="text-sm text-fg-subtle">{empty}</p>
      ) : (
        <ul className="list-disc space-y-1 pl-5 text-sm text-fg-muted">
          {items.map((item) => <li key={item}>{item}</li>)}
        </ul>
      )}
    </div>
  );
}

// Full detail for one answer: the answer as given, its scores and the feedback.
export function AnswerReview({
  number,
  question,
  answer,
  evaluator,
}: {
  number: number;
  question: InterviewQuestion;
  answer: InterviewAnswer;
  evaluator: 'mock' | 'ai';
}) {
  const e = answer.evaluation;
  return (
    <div className="space-y-4">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-ember">Question {number}</p>
        <p className="font-display text-lg font-semibold text-fg">{question.text}</p>
      </div>

      <div data-no-translate={answer.text.trim() ? true : undefined} className="whitespace-pre-wrap rounded-2xl border-l-2 border-accent bg-surface-2/50 p-4 text-sm text-fg-muted">
        {answer.text.trim() || 'No answer was given.'}
      </div>
      {answer.timedOut && <p className="notice-warning !text-xs">The time for this question ran out before you moved on.</p>}

      {e?.irrelevant && (
        <p className="flex items-center gap-2 rounded-xl border border-danger/50 bg-danger/10 p-3 text-sm font-medium text-danger" role="alert">
          <AlertTriangle size={16} />
          {IRRELEVANT_MESSAGE}
        </p>
      )}

      {e && (
        <>
          <EvaluationBadge evaluator={evaluator} />
          <div className="space-y-2">
            <ScoreBar label="Answer relevance" score={e.relevance} />
            <ScoreBar label="Technical accuracy" score={e.accuracy} />
            <ScoreBar label="Completeness" score={e.completeness} />
            <ScoreBar label="Communication and clarity" score={e.clarity} />
            <ScoreBar label="Overall" score={e.overall} />
          </div>
          <Notes title="Strengths" items={e.strengths} empty="None identified." />
          <Notes title="Missing concepts" items={e.missingConcepts} empty="None identified." />
          <Notes title="Suggestions for improvement" items={e.suggestions} empty="None." />
          <div className="rounded-2xl border border-sky/30 bg-sky/[0.07] p-4">
            <h4 className="mb-1 text-sm font-bold text-sky">Example of a stronger answer</h4>
            <p className="text-sm text-fg-muted">{e.strongerExample}</p>
            <p className="mt-2 text-xs text-fg-subtle">
              {evaluator === 'ai' ? 'Written by the AI for this question.' : 'Reference answer from the question bank.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <AskAi
              className="w-full"
              label="Explain this feedback"
              system={FEEDBACK_SYSTEM}
              question={() => `${interviewContext(question, answer)}\n\nExplain this feedback to the candidate.`}
              query={() => question.text}
              retrieval={{ scopes: ['interview'], limit: 4 }}
              maxTokens={1400}
            />
            <AskAi
              className="w-full"
              label="Practise follow-up questions"
              system={FOLLOW_UP_SYSTEM}
              question={() => `${interviewContext(question, answer)}\n\nAsk the follow-up questions.`}
              query={() => `${question.text} ${answer.text.slice(0, 500)}`}
              retrieval={{ scopes: ['interview'], limit: 4 }}
            />
          </div>
        </>
      )}
    </div>
  );
}
