import { Link, useNavigate, useParams } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { askedQuestionIds, myInterviews, setState, useAppState } from '../../store';
import { buildInterview, categoryText, difficultyText, EVALUATION_LABEL, roleText, summarise } from '../../services/interview';
import { AnswerReview } from '../../components/interview/AnswerReview';
import { MockBadge } from '../../components/interview/MockBadge';
import { ScoreBar } from '../../components/interview/ScoreBar';

function List({ title, items, empty }: { title: string; items: string[]; empty: string }) {
  return (
    <div className="card space-y-2">
      <h2 className="font-semibold text-white">{title}</h2>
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

export function InterviewReport() {
  const { id } = useParams();
  const nav = useNavigate();
  const state = useAppState();
  const record = myInterviews(state).find((r) => r.id === id);

  if (!record || !record.completedAt || record.overall === undefined) {
    return (
      <div className="card space-y-3">
        <p className="text-white">This report is not available. It may still be in progress.</p>
        <div className="flex flex-wrap gap-3">
          <Link className="btn-ghost" to="/interview">Back to interview</Link>
          <Link className="btn-ghost" to="/interview/history">Interview history</Link>
        </div>
      </div>
    );
  }

  const s = summarise(record);
  const { config } = record;

  function retake() {
    if (!state.session) return;
    const fresh = buildInterview(config, state.session, askedQuestionIds(state));
    setState((st) => ({ ...st, interviews: [fresh, ...st.interviews] }));
    nav('/interview/session');
  }

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <p className="text-sm text-pink-300">{new Date(record.completedAt).toLocaleString()}</p>
        <h1 className="text-3xl font-bold text-white">Interview performance report</h1>
        <p className="text-slate-400">
          {categoryText(config)} · {difficultyText(config)} level · {roleText(config) ?? 'No job role'} · {config.count} questions
        </p>
      </header>

      {config.notes && config.notes.length > 0 && (
        <div className="space-y-1 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-200" role="status">
          <div className="font-medium">Fallback questions were used in this interview</div>
          <ul className="list-disc space-y-1 pl-5">
            {config.notes.map((n) => <li key={n}>{n}</li>)}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-500/40 p-3 text-sm text-amber-200">
        <MockBadge />
        <span>These scores are placeholders for testing the layout. They do not judge the meaning of your answers.</span>
      </div>

      <section className="card grid gap-6 md:grid-cols-[auto_1fr] md:items-center">
        <div>
          <div className="text-sm text-slate-400">Overall interview score</div>
          <div className="text-5xl font-bold text-white">{record.overall}<span className="text-2xl text-slate-400">/10</span></div>
          <div className="mt-1 text-xs text-slate-400">{s.answered} of {record.questions.length} questions answered</div>
        </div>
        <div className="space-y-2">
          <p className="text-xs text-slate-500">{EVALUATION_LABEL}</p>
          {record.answers.map((a, i) => (
            <ScoreBar key={a.questionId} label={`Q${i + 1}`} score={a.evaluation?.overall ?? 0} />
          ))}
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <List title="Strengths" items={s.strengths} empty="No strengths were identified by the mock evaluation." />
        <List title="Areas requiring improvement" items={s.improvements} empty="No specific areas were identified by the mock evaluation." />
        <div className="card space-y-2">
          <h2 className="font-semibold text-white">Weakest questions</h2>
          {s.weakest.map((w) => (
            <p key={w.number} className="text-sm text-slate-300">Q{w.number} ({w.overall}/10): {w.text}</p>
          ))}
        </div>
        <List title="Recommended topics to study" items={s.topics} empty="" />
        <List title="Suggested next learning activities" items={s.nextSteps} empty="" />
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-white">Question details</h2>
        {record.questions.map((q, i) => (
          <details key={q.id} className="card group !p-4">
            <summary className="cursor-pointer font-medium text-white">
              Question {i + 1}: <span className="font-normal text-slate-300">{q.text}</span>
              {record.answers[i].evaluation && <span className="ml-2 text-xs text-purple-300">{record.answers[i].evaluation?.overall}/10</span>}
            </summary>
            <div className="mt-4">
              <AnswerReview number={i + 1} question={q} answer={record.answers[i]} />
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
