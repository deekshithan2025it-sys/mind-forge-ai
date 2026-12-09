import { Link } from 'react-router-dom';
import { myInterviews, useAppState } from '../../store';
import { categoryText, difficultyText, EVALUATION_LABEL, roleText } from '../../services/interview';

export function InterviewHistory() {
  const state = useAppState();
  const completed = myInterviews(state).filter((r) => r.completedAt && r.overall !== undefined);

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white">Interview history</h1>
          <p className="mt-1 text-slate-400">Your completed mock interviews, newest first. Scores are labelled "{EVALUATION_LABEL}".</p>
        </div>
        <Link to="/interview" className="btn">Start new interview</Link>
      </header>

      {completed.length === 0 ? (
        <div className="card space-y-3">
          <p className="text-slate-400">You have not completed a mock interview yet.</p>
          <Link className="btn-ghost" to="/interview">Set up an interview</Link>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {completed.map((r) => (
            <Link key={r.id} to={`/interview/report/${r.id}`} className="card space-y-3 transition hover:border-pink-500/50">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-semibold text-white">{roleText(r.config) ?? categoryText(r.config)}</div>
                  <div className="text-xs text-pink-300">{categoryText(r.config)} · {difficultyText(r.config)}</div>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-bold text-white">{r.overall}<span className="text-sm text-slate-400">/10</span></div>
                  <div className="text-xs text-slate-500">{EVALUATION_LABEL}</div>
                </div>
              </div>
              <div className="flex justify-between text-xs text-slate-400">
                <span>{new Date(r.completedAt ?? r.startedAt).toLocaleDateString()}</span>
                <span>{r.config.count} questions</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
