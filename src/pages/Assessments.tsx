import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { updateJourney, updateStep, useAppState } from '../store';
import { finalQuestions, finalTasks } from '../services/simulatedAI';
import { canResubmit, finalReadyToFinish, finalTaken, journeyCertificateEligible } from '../services/completion';
import { TaskPanel } from '../components/TaskPanel';
import type { Mcq } from '../types';

// MCQ form: scoring and explanations. The caller decides when it may be shown.
function QuizForm({ questions, onSubmit, onSkip }: { questions: Mcq[]; onSubmit: (correct: number) => void; onSkip?: () => void }) {
  const [answers, setAnswers] = useState<(number | undefined)[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const score = questions.filter((q, i) => answers[i] === q.answer).length;
  const allAnswered = questions.every((_, i) => answers[i] !== undefined);

  return (
    <div className="space-y-6">
      {submitted && (
        <div className="card">
          <div className="text-sm text-slate-400">Correct answers</div>
          <div className="text-3xl font-bold text-white">{score} / {questions.length}</div>
        </div>
      )}
      {questions.map((q, qi) => (
        <div key={q.question} className="card space-y-3">
          <div className="font-medium text-white">{qi + 1}. {q.question}</div>
          <div className="grid gap-2">
            {q.options.map((opt, oi) => {
              const selected = answers[qi] === oi;
              const correct = submitted && oi === q.answer;
              const wrong = submitted && selected && oi !== q.answer;
              return (
                <button
                  key={opt}
                  disabled={submitted}
                  onClick={() => setAnswers((a) => { const next = [...a]; next[qi] = oi; return next; })}
                  className={`rounded-xl border px-4 py-2 text-left text-sm transition ${
                    correct ? 'border-emerald-500 bg-emerald-500/10 text-emerald-200'
                    : wrong ? 'border-red-500 bg-red-500/10 text-red-200'
                    : selected ? 'border-purple-500 bg-purple-500/10 text-white'
                    : 'border-white/10 hover:bg-white/5'
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
          {submitted && <p className="text-sm text-slate-400">{q.explanation}</p>}
        </div>
      ))}
      {!submitted && (
        <div className="flex flex-wrap gap-3">
          <button className="btn" disabled={!allAnswered} onClick={() => { setSubmitted(true); onSubmit(score); }}>
            {allAnswered ? 'Submit MCQ' : `Answer all ${questions.length} questions to submit`}
          </button>
          {onSkip && <button className="btn-ghost" onClick={onSkip}>Skip this MCQ</button>}
        </div>
      )}
    </div>
  );
}

function NotFound() {
  return <p className="text-slate-400">Not found. <Link className="text-purple-400" to="/">Back to dashboard</Link></p>;
}

export function McqPage() {
  const { id, n } = useParams();
  const nav = useNavigate();
  const journey = useAppState().journeys.find((x) => x.id === id);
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
      <div className="card space-y-4">
        <div className="text-sm text-slate-400">Your MCQ score</div>
        <div className="text-3xl font-bold text-white">{step.mcqScore} / {step.mcq.length}</div>
        {allowed ? (
          <button className="btn-ghost" onClick={() => setResubmitting(true)}>Resubmit once</button>
        ) : (
          <p className="text-sm text-slate-400">{closed ? 'This attempt is closed.' : 'No resubmissions left for this MCQ.'}</p>
        )}
      </div>
    );
  } else if (!attempted && closed) {
    body = <p className="text-slate-400">This attempt is closed, so this MCQ can no longer be submitted.</p>;
  } else {
    body = (
      <QuizForm
        questions={step.mcq}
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
    <div className="space-y-6">
      <Link to={`/journeys/${j.id}/steps/${step.number}`} className="btn-ghost">Back to lesson</Link>
      <header>
        <p className="text-sm text-pink-300">Lesson {step.number} · MCQ (out of 5) · Submissions {step.mcqAttempts} of 2</p>
        <h1 className="text-3xl font-bold text-white">{step.title}</h1>
        <p className="mt-1 text-sm text-slate-400">Each correct answer is worth 1 mark. You can submit once and resubmit once.</p>
      </header>
      {body}
    </div>
  );
}

export function FinalPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const journey = useAppState().journeys.find((x) => x.id === id);
  const [resubmittingMcq, setResubmittingMcq] = useState(false);
  if (!journey) return <NotFound />;
  const j = journey;
  const done = j.steps.filter((s) => s.status === 'completed').length;

  if (done < j.steps.length) {
    return (
      <div className="card space-y-3">
        <p className="text-white">The final assessment unlocks once every lesson is completed ({done} of {j.steps.length}).</p>
        <Link className="btn-ghost" to={`/journeys/${j.id}`}>Back to roadmap</Link>
      </div>
    );
  }

  const closed = j.closed === true;
  const total = (j.finalScore ?? 0) + (j.finalTaskScore ?? 0);
  const mcqAllowed = canResubmit(j.finalMcqAttempts) && !closed;
  const taskAllowed = canResubmit(j.finalTaskAttempts) && !closed;

  return (
    <div className="space-y-8">
      <Link to={`/journeys/${j.id}`} className="btn-ghost">Back to roadmap</Link>
      <header>
        <p className="text-sm text-pink-300">Final comprehensive assessment · 50 marks</p>
        <h1 className="text-3xl font-bold text-white">{j.topic}</h1>
        <p className="mt-1 text-sm text-slate-400">Final marks secured: {total} / 50</p>
      </header>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-white">Part A: Multiple choice (20 marks)</h2>
        {j.finalScore !== undefined && !resubmittingMcq ? (
          <div className="card space-y-3">
            <p className="text-sm text-pink-200">Marks secured: {j.finalScore} / 20</p>
            {mcqAllowed ? (
              <button className="btn-ghost" onClick={() => setResubmittingMcq(true)}>Resubmit once</button>
            ) : (
              <p className="text-sm text-slate-400">{closed ? 'This attempt is closed.' : 'No resubmissions left for this part.'}</p>
            )}
          </div>
        ) : (
          <QuizForm
            questions={finalQuestions(j)}
            onSubmit={(correct) => {
              updateJourney(j.id, (jj) => ({ ...jj, finalScore: correct * 4, finalMcqAttempts: (jj.finalMcqAttempts ?? 0) + 1, finalAttempts: jj.finalAttempts + 1 }));
              setResubmittingMcq(false);
            }}
          />
        )}
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-white">Part B: Tasks to complete (30 marks)</h2>
        <TaskPanel
          tasks={finalTasks(j)}
          format={j.taskFormat ?? 'text'}
          runnable={/python/i.test(j.track ?? j.topic)}
          savedNotes={j.finalTaskNotes}
          savedMarks={j.finalTaskScore}
          savedFeedback={j.finalTaskFeedback}
          maxMarks={30}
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
      </section>

      {finalTaken(j) && journeyCertificateEligible(j) && (
        <section className="card border-pink-500/40">
          <div className="font-semibold text-white">Certificate earned</div>
          <Link className="btn mt-3" to={`/certificates/${j.id}`}>View certificate</Link>
        </section>
      )}

      {finalReadyToFinish(j) && (
        <section className="card space-y-3 border-amber-500/40">
          <div className="font-semibold text-white">Not yet eligible for a certificate</div>
          <p className="text-sm text-slate-300">
            Total marks must exceed 50% of 200. You can still resubmit within your limits. When you are done, finish this attempt. Finishing closes it, and you will need to re-enroll.
          </p>
          <button
            className="btn-ghost"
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
