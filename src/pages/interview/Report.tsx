import { Link, useNavigate, useParams } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { askedQuestionIds, myInterviews, setState, useAppState } from '../../store';
import { buildInterview, categoryText, difficultyText, evaluationLabel, IRRELEVANT_MESSAGE, roleText, summarise } from '../../services/interview';
import { AnswerReview } from '../../components/interview/AnswerReview';
import { EvaluationBadge } from '../../components/interview/MockBadge';
import { ScoreBar } from '../../components/interview/ScoreBar';
import { ApiError } from '../../services/api';
import { createRemoteInterview, reportSyncError } from '../../services/sync';

function List({ title, items, empty }: { title: string; items: string[]; empty: string }) {
  return (
    <div className="card space-y-2">
      <h2 className="font-semibold text-fg">{title}</h2>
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

export function InterviewReport() {
  const { id } = useParams();
  const nav = useNavigate();
  const state = useAppState();
  const record = myInterviews(state).find((r) => r.id === id);

  if (!record || !record.completedAt || record.overall === undefined) {
    return (
      <div className="card space-y-3">
        <p className="text-fg">This report is not available. It may still be in progress.</p>
        <div className="flex flex-wrap gap-3">
          <Link className="btn-ghost" to="/interview">Back to interview</Link>
          <Link className="btn-ghost" to="/interview/history">Interview history</Link>
        </div>
      </div>
    );
  }

  const s = summarise(record);
  // Question numbers of answers that did not address the question.
  const irrelevant = record.answers.flatMap((a, i) => (a.evaluation?.irrelevant ? [i + 1] : []));
  const { config } = record;

  async function retake() {
    if (!state.session) return;
    try {
      const saved = await createRemoteInterview(buildInterview(config, state.session, askedQuestionIds(state)));
      setState((st) => ({ ...st, interviews: [saved, ...st.interviews] }));
      nav('/interview/session');
    } catch (err) {
      reportSyncError(err instanceof ApiError ? `Could not start a new interview. ${err.message}` : 'Could not start a new interview. Please try again.');
    }
  }

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <p className="text-sm text-accent">{new Date(record.completedAt).toLocaleString()}</p>
        <h1 className="text-3xl font-bold tracking-tight text-fg">Interview performance report</h1>
        <p className="text-fg-muted">
          {categoryText(config)} · {difficultyText(config)} level · {roleText(config) ?? 'No job role'} · {config.count} questions
        </p>
      </header>

      {config.notes && config.notes.length > 0 && (
        <div className="space-y-1 rounded-xl border border-warning/40 bg-warning/10 p-3 text-sm text-warning" role="status">
          <div className="font-medium">Fallback questions were used in this interview</div>
          <ul className="list-disc space-y-1 pl-5">
            {config.notes.map((n) => <li key={n}>{n}</li>)}
          </ul>
        </div>
      )}

      <div
        className={`flex flex-wrap items-center gap-3 rounded-xl border p-3 text-sm ${
          record.evaluator === 'ai' ? 'border-accent/40 text-fg-muted' : 'border-warning/40 text-warning'
        }`}
      >
        <EvaluationBadge evaluator={record.evaluator} />
        <span>
          {record.evaluator === 'ai'
            ? 'Your answers were marked by AI for relevance, accuracy, completeness and clarity. Use the feedback as practice guidance.'
            : 'The AI was not available, so these scores come from a simple length-based scorer and do not judge the meaning of your answers.'}
        </span>
      </div>

      <section className="card grid gap-6 md:grid-cols-[auto_1fr] md:items-center">
        <div>
          <div className="text-sm text-fg-muted">Overall interview score</div>
          <div className="text-5xl font-bold text-fg">{record.overall}<span className="text-2xl text-fg-muted">/10</span></div>
          <div className="mt-1 text-xs text-fg-muted">{s.answered} of {record.questions.length} questions answered</div>
          {irrelevant.length > 0 && (
            <div className="mt-2 text-xs font-medium text-danger">
              {IRRELEVANT_MESSAGE.replace('Your answer is', irrelevant.length === 1 ? '1 answer was' : `${irrelevant.length} answers were`)} (Q{irrelevant.join(', Q')})
            </div>
          )}
        </div>
        <div className="space-y-2">
          <p className="text-xs text-fg-subtle">{evaluationLabel(record.evaluator)}</p>
          {record.answers.map((a, i) => (
            <ScoreBar key={a.questionId} label={`Q${i + 1}${a.evaluation?.irrelevant ? ' · irrelevant' : ''}`} score={a.evaluation?.overall ?? 0} />
          ))}
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <List title="Strengths" items={s.strengths} empty="No strengths were identified." />
        <List title="Areas requiring improvement" items={s.improvements} empty="No specific areas were identified." />
        <div className="card space-y-2">
          <h2 className="font-semibold text-fg">Weakest questions</h2>
          {s.weakest.map((w) => (
            <p key={w.number} className="text-sm text-fg-muted">Q{w.number} ({w.overall}/10): {w.text}</p>
          ))}
        </div>
        <List title="Recommended topics to study" items={s.topics} empty="" />
        <List title="Suggested next learning activities" items={s.nextSteps} empty="" />
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-fg">Question details</h2>
        {record.questions.map((q, i) => (
          <details key={q.id} className="card group !p-4">
            <summary className="cursor-pointer font-medium text-fg">
              Question {i + 1}: <span className="font-normal text-fg-muted">{q.text}</span>
              {record.answers[i].evaluation && <span className="ml-2 text-xs text-accent">{record.answers[i].evaluation?.overall}/10</span>}
            </summary>
            <div className="mt-4">
              <AnswerReview number={i + 1} question={q} answer={record.answers[i]} evaluator={record.evaluator} />
            </div>
          </details>
        ))}
      </section>

      <div className="flex flex-wrap gap-3">
        <button className="btn" onClick={retake}><RefreshCw size={16} />Retake Interview</button>
        <Link className="btn-ghost" to="/interview/history">Interview history</Link>
      </div>
    </div>
  );
}
