import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Award, Check, ClipboardCheck, Flag, Lock, PartyPopper, RotateCcw, SkipForward, Trophy, Wrench, X } from 'lucide-react';
import { myJourney, updateJourney, updateStep, useAppState } from '../store';
import { finalQuestions, finalTasks } from '../services/simulatedAI';
import { canResubmit, finalReadyToFinish, finalTaken, journeyCertificateEligible } from '../services/completion';
import { TaskPanel } from '../components/TaskPanel';
import { AskAi } from '../components/AskAi';
import { BackLink, Bar, EmptyState, PageHeader, Ring } from '../components/ui';
import type { Mcq } from '../types';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

function ScoreCard({ label, score, max, children }: { label: string; score: number; max: number; children?: ReactNode }) {
  const pct = max === 0 ? 0 : Math.round((score / max) * 100);
  return (
    <div className="card page-enter flex flex-wrap items-center gap-6 !p-6">
      <Ring pct={pct} size={104} stroke={9}>
        <span className="font-display text-2xl font-semibold text-fg">{pct}%</span>
      </Ring>
      <div className="min-w-0 flex-1 space-y-2">
        <div className="text-xs font-bold uppercase tracking-wider text-fg-subtle">{label}</div>
        <div className="font-display text-4xl font-semibold text-fg">{score}<span className="text-xl text-fg-subtle"> / {max}</span></div>
        {children}
      </div>
    </div>
  );
}

// Where an MCQ comes from, so the AI can explain it from the right lesson (RAG).
interface QuizContext {
  journeyId: string;
  topic: string;
  step?: number;
  lessonTitle?: string;
}

const EXPLAIN_SYSTEM = `You are Nova, the AI tutor in MindForge AI. A learner has just submitted a multiple-choice assessment and asks you to explain one question. Explain why the correct answer is right and, if the learner chose another option, exactly why that option is wrong and what misconception may have led to it. Use the retrieved lesson sources, a short concrete example, and plain language. Keep it under 200 words, in Markdown. Be encouraging.`;

function explainQuestion(q: Mcq, chosen: number | undefined, context: QuizContext): string {
  const options = q.options.map((o, i) => `${LETTERS[i]}. ${o}`).join('\n');
  const pick = chosen === undefined ? 'The learner did not answer.' : `The learner chose ${LETTERS[chosen]}${chosen === q.answer ? ' (correct)' : ' (incorrect)'}.`;
  return `Course: "${context.topic}"${context.lessonTitle ? `, lesson "${context.lessonTitle}"` : ' (final assessment)'}.

Question: ${q.question}
${options}
Correct answer: ${LETTERS[q.answer]}. ${q.options[q.answer]}
${pick}
Explanation given with the question: ${q.explanation}

Explain this question to the learner.`;
}

// MCQ form: scoring and explanations. The caller decides when it may be shown.
function QuizForm({ questions, onSubmit, onSkip, context }: { questions: Mcq[]; onSubmit: (correct: number) => void; onSkip?: () => void; context: QuizContext }) {
  const [answers, setAnswers] = useState<(number | undefined)[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const score = questions.filter((q, i) => answers[i] === q.answer).length;
  const allAnswered = questions.every((_, i) => answers[i] !== undefined);
  const answeredCount = questions.filter((_, i) => answers[i] !== undefined).length;

  return (
    <div className="space-y-5">
      {submitted && (
        <ScoreCard label="Correct answers" score={score} max={questions.length}>
          {score === questions.length && <p className="flex items-center gap-2 text-sm font-semibold text-accent"><PartyPopper size={16} />Perfect score!</p>}
        </ScoreCard>
      )}
      {questions.map((q, qi) => (
        <fieldset key={q.question} className="card space-y-4 !p-5 sm:!p-6">
          <legend className="sr-only">Question {qi + 1}</legend>
          <div className="flex gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent/15 font-display text-sm font-semibold text-accent">{qi + 1}</span>
            <div className="pt-1 font-semibold leading-snug text-fg">{q.question}</div>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {q.options.map((opt, oi) => {
              const selected = answers[qi] === oi;
              const correct = submitted && oi === q.answer;
              const wrong = submitted && selected && oi !== q.answer;
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={submitted}
                  aria-pressed={selected}
                  onClick={() => setAnswers((a) => { const next = [...a]; next[qi] = oi; return next; })}
                  className={`group flex items-center gap-3 rounded-2xl border px-4 py-3 text-left text-sm transition duration-200 ${
                    correct ? 'border-success bg-success/10 text-success'
                    : wrong ? 'border-danger bg-danger/10 text-danger'
                    : selected ? 'border-accent bg-accent/10 text-fg shadow-glow'
                    : 'border-line text-fg-muted hover:-translate-y-px hover:border-accent/40 hover:text-fg'
                  } disabled:cursor-default`}
                >
                  <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                    correct ? 'bg-success text-white' : wrong ? 'bg-danger text-white' : selected ? 'bg-accent text-on-accent' : 'bg-surface-2 text-fg-subtle'
                  }`}>
                    {correct ? <Check size={14} strokeWidth={3} /> : wrong ? <X size={14} strokeWidth={3} /> : LETTERS[oi]}
                  </span>
                  {opt}
                </button>
              );
            })}
          </div>
          {submitted && <p className="notice-accent !text-fg-muted">{q.explanation}</p>}
          {submitted && (
            <AskAi
              label={answers[qi] === q.answer ? 'Explain in more depth' : 'Explain my mistake'}
              system={EXPLAIN_SYSTEM}
              question={() => explainQuestion(q, answers[qi], context)}
              query={() => `${q.question} ${q.options[q.answer]}`}
              retrieval={{ scopes: ['journey', 'course'], journeyId: context.journeyId, step: context.step, limit: 4 }}
            />
          )}
        </fieldset>
      ))}
      {!submitted && (
        <div className="sticky bottom-24 z-20 flex flex-wrap items-center gap-4 rounded-2xl border border-line/70 bg-surface/90 p-4 shadow-card backdrop-blur-xl lg:bottom-4">
          <div className="min-w-[10rem] flex-1">
            <div className="mb-1.5 flex justify-between text-xs text-fg-subtle"><span>Answered</span><span className="font-semibold text-fg">{answeredCount} / {questions.length}</span></div>
            <Bar value={answeredCount} max={questions.length} />
          </div>
          {onSkip && <button className="btn-ghost" onClick={onSkip}><SkipForward size={16} />Skip this MCQ</button>}
          <button className="btn" disabled={!allAnswered} onClick={() => { setSubmitted(true); onSubmit(score); }}>
            {allAnswered ? 'Submit MCQ' : `Answer all ${questions.length} questions to submit`}
          </button>
        </div>
      )}
    </div>
  );
}

function NotFound() {
  return <EmptyState icon={Flag} title="Not found" action={<Link className="btn" to="/">Back to dashboard</Link>} />;
}

export function McqPage() {
  const { id, n } = useParams();
  const nav = useNavigate();
  const journey = myJourney(useAppState(), id);
  const [resubmitting, setResubmitting] = useState(false);
  const idx = Number(n) - 1;
  const step = journey?.steps[idx];
  if (!journey || !step) return <NotFound />;
  const j = journey;
  const closed = j.closed === true;
  const attempted = step.mcqScore !== undefined;
  const allowed = canResubmit(step.mcqAttempts) && !closed;

  let body;
  if (attempted && !resubmitting) {
    body = (
      <ScoreCard label="Your MCQ score" score={step.mcqScore ?? 0} max={step.mcq.length}>
        {allowed ? (
          <button className="btn-secondary" onClick={() => setResubmitting(true)}><RotateCcw size={16} />Resubmit once</button>
        ) : (
          <p className="text-sm text-fg-muted">{closed ? 'This attempt is closed.' : 'No resubmissions left for this MCQ.'}</p>
        )}
      </ScoreCard>
    );
  } else if (!attempted && closed) {
    body = <EmptyState icon={Lock} title="This attempt is closed" text="This MCQ can no longer be submitted." />;
  } else {
    body = (
      <QuizForm
        questions={step.mcq}
        context={{ journeyId: j.id, topic: j.topic, step: step.number, lessonTitle: step.title }}
        onSubmit={(correct) => {
          updateStep(j.id, idx, (st) => ({ ...st, mcqStatus: 'completed', mcqScore: correct, mcqAttempts: st.mcqAttempts + 1 }));
          setResubmitting(false);
        }}
        onSkip={!attempted ? () => {
          updateStep(j.id, idx, (st) => ({ ...st, mcqStatus: 'skipped' }));
          nav(`/journeys/${j.id}/steps/${step.number}`);
        } : undefined}
      />
    );
  }

  return (
    <div className="space-y-8">
      <BackLink to={`/journeys/${j.id}/steps/${step.number}`}>Back to lesson</BackLink>
      <PageHeader
        eyebrow={`Lesson ${step.number} · MCQ (out of 5) · Submissions ${step.mcqAttempts} of 2`}
        icon={ClipboardCheck}
        title={step.title}
        description="Each correct answer is worth 1 mark. You can submit once and resubmit once."
      />
      {body}
    </div>
  );
}

export function FinalPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const journey = myJourney(useAppState(), id);
  const [resubmittingMcq, setResubmittingMcq] = useState(false);
  if (!journey) return <NotFound />;
  const j = journey;
  const done = j.steps.filter((s) => s.status === 'completed').length;

  if (done < j.steps.length) {
    return (
      <div className="space-y-8">
        <BackLink to={`/journeys/${j.id}`}>Back to roadmap</BackLink>
        <EmptyState
          icon={Lock}
          title="The final assessment is locked"
          text={`It unlocks once every lesson is completed (${done} of ${j.steps.length}).`}
          action={
            <div className="w-64 space-y-3">
              <Bar value={done} max={j.steps.length} />
              <Link className="btn w-full" to={`/journeys/${j.id}`}>Back to roadmap</Link>
            </div>
          }
        />
      </div>
    );
  }

  const closed = j.closed === true;
  const total = (j.finalScore ?? 0) + (j.finalTaskScore ?? 0);
  const mcqAllowed = canResubmit(j.finalMcqAttempts) && !closed;
  const taskAllowed = canResubmit(j.finalTaskAttempts) && !closed;

  return (
    <div className="space-y-8">
      <BackLink to={`/journeys/${j.id}`}>Back to roadmap</BackLink>

      <section className="rise relative overflow-hidden rounded-2xl border border-line bg-surface p-6 shadow-card sm:p-8">
        <div className="relative flex flex-wrap items-center justify-between gap-6">
          <div className="space-y-3">
            <p className="eyebrow !text-ember"><Trophy size={13} />Final comprehensive assessment · 50 marks</p>
            <h1 className="display text-4xl">{j.topic}</h1>
            <p className="text-fg-muted">Final marks secured: <span className="font-semibold text-fg">{total} / 50</span></p>
          </div>
          <Ring pct={(total / 50) * 100} size={128} stroke={11}>
            <span className="font-display text-3xl font-semibold text-fg">{total}</span>
            <span className="text-[10px] font-bold uppercase tracking-widest text-fg-subtle">of 50</span>
          </Ring>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="section-title flex items-center gap-2"><span className="chip-accent">Part A</span>Multiple choice</h2>
          <span className="text-sm font-semibold text-fg-subtle">20 marks</span>
        </div>
        {j.finalScore !== undefined && !resubmittingMcq ? (
          <ScoreCard label="Marks secured" score={j.finalScore} max={20}>
            {mcqAllowed ? (
              <button className="btn-secondary" onClick={() => setResubmittingMcq(true)}><RotateCcw size={16} />Resubmit once</button>
            ) : (
              <p className="text-sm text-fg-muted">{closed ? 'This attempt is closed.' : 'No resubmissions left for this part.'}</p>
            )}
          </ScoreCard>
        ) : (
          <QuizForm
            questions={finalQuestions(j)}
            context={{ journeyId: j.id, topic: j.topic }}
            onSubmit={(correct) => {
              updateJourney(j.id, (jj) => ({ ...jj, finalScore: correct * 4, finalMcqAttempts: (jj.finalMcqAttempts ?? 0) + 1, finalAttempts: jj.finalAttempts + 1 }));
              setResubmittingMcq(false);
            }}
          />
        )}
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="section-title flex items-center gap-2"><span className="chip-ember">Part B</span>Tasks to complete</h2>
          <span className="text-sm font-semibold text-fg-subtle">30 marks</span>
        </div>
        <div className="card !p-6">
          <TaskPanel
            tasks={finalTasks(j)}
            format={j.taskFormat ?? 'text'}
            runnable={/python/i.test(j.track ?? j.topic)}
            savedNotes={j.finalTaskNotes}
            savedMarks={j.finalTaskScore}
            savedFeedback={j.finalTaskFeedback}
            maxMarks={30}
            ai={{ journeyId: j.id, topic: j.topic }}
            canEdit={taskAllowed}
            onSubmit={(notes, marks, feedback) =>
              updateJourney(j.id, (jj) => ({
                ...jj,
                finalTaskNotes: notes,
                finalTaskScore: marks,
                finalTaskFeedback: feedback,
                finalTaskAttempts: (jj.finalTaskAttempts ?? 0) + 1,
                finalAttempts: jj.finalAttempts + 1,
              }))
            }
          />
        </div>
      </section>

      {finalTaken(j) && journeyCertificateEligible(j) && (
        <section className="relative overflow-hidden rounded-2xl border border-accent/40 bg-surface p-8 text-center shadow-glow">
          <span className="pop-in mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-accent text-on-accent"><Award size={30} /></span>
          <div className="display mt-4 text-3xl">Certificate earned</div>
          <p className="mt-1 text-fg-muted">You completed every lesson with at least 50% of the total marks.</p>
          <Link className="btn mt-5 !px-6 !py-3" to={`/certificates/${j.id}`}>View certificate</Link>
        </section>
      )}

      {finalReadyToFinish(j) && (
        <section className="card space-y-3 !border-warning/40">
          <div className="flex items-center gap-2 font-semibold text-fg"><Wrench size={18} className="text-warning" />Not yet eligible for a certificate</div>
          <p className="text-sm text-fg-muted">
            Total marks must reach at least 50% of the maximum. You can still resubmit within your limits. When you are done, finish this attempt. Finishing closes it, and you will need to re-enroll.
          </p>
          <button
            className="btn-danger"
            onClick={() => {
              if (window.confirm('Finish this attempt? It will close and you will need to re-enroll to try again.')) {
                updateJourney(j.id, (jj) => ({ ...jj, closed: true, closedAt: new Date().toISOString() }));
                nav(`/journeys/${j.id}`);
              }
            }}
          >
            Finish attempt
          </button>
        </section>
      )}
    </div>
  );
}
