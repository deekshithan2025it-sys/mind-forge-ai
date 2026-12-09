import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Mic, Search } from 'lucide-react';
import { myJourneys, useAppState } from '../store';
import { listenOnce } from '../services/speech';
import { journeyBadge, journeyMarks, journeyProgress } from '../services/completion';

const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];

export function HistoryPage() {
  const state = useAppState();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState(params.get('q') ?? '');
  const [status, setStatus] = useState('');

  // Keep the box in sync when a search arrives through the URL.
  useEffect(() => {
    setQuery(params.get('q') ?? '');
  }, [params]);

  const q = query.trim().toLowerCase();
  const journeys = myJourneys(state).filter((j) => `${j.topic} ${j.description} ${j.difficulty}`.toLowerCase().includes(q));

  function update(value: string) {
    setQuery(value);
    setParams(value ? { q: value } : {});
  }

  function voice() {
    const started = listenOnce(
      (text) => {
        setStatus('');
        update(text);
      },
      (message) => setStatus(message),
    );
    if (started) setStatus('Listening...');
  }

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-bold text-white">History</h1>
        <p className="mt-1 text-slate-400">Your learning journeys by level, with completion and total marks for each.</p>
      </header>

      <div className="card flex items-center gap-3 !p-3">
        <Search size={16} className="text-slate-500" />
        <input
          className="w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-500"
          placeholder="Search by topic, description or difficulty"
          value={query}
          onChange={(e) => update(e.target.value)}
        />
        {state.preferences.voiceSearch && (
          <button type="button" onClick={voice} aria-label="Voice search" className="text-slate-400 hover:text-white">
            <Mic size={16} />
          </button>
        )}
      </div>
      {status && <p className="text-sm text-pink-200">{status}</p>}

      {LEVELS.map((level) => {
        const list = journeys.filter((j) => j.difficulty === level);
        return (
          <section key={level} className="space-y-3">
            <h2 className="text-lg font-semibold text-pink-300">{level}</h2>
            {list.length === 0 ? (
              <div className="card text-sm text-slate-500">No {level.toLowerCase()} journeys yet.</div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {list.map((j) => {
                  const progress = journeyProgress(j);
                  const marks = journeyMarks(j);
                  return (
                    <Link key={j.id} to={`/journeys/${j.id}`} className="card transition hover:border-pink-500/50">
                      <div className="font-semibold text-white">{j.topic}</div>
                      <span className="mt-1 inline-block rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-slate-300">{journeyBadge(j)}</span>
                      {j.description && <p className="mt-1 line-clamp-2 text-xs text-slate-400">{j.description}</p>}
                      <div className="mt-4 flex justify-between text-xs text-slate-400">
                        <span>Completion: <span className="font-semibold text-white">{progress.pct}%</span> ({progress.done} of {progress.count} steps)</span>
                      </div>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                        <div className="h-full bg-gradient-to-r from-purple-500 to-pink-500" style={{ width: `${progress.pct}%` }} />
                      </div>
                      <div className="mt-3 text-xs text-slate-400">
                        Total marks: <span className="font-semibold text-white">{marks.total} / {marks.max}</span> ({marks.pct}%)
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
