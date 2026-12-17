import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowUpRight, History as HistoryIcon, Mic, Search, X } from 'lucide-react';
import { myJourneys, useAppState } from '../store';
import { listenOnce } from '../services/speech';
import { journeyBadge, journeyMarks, journeyProgress } from '../services/completion';
import { Bar, EmptyState, PageHeader, Ring } from '../components/ui';

const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];
const LEVEL_TONE: Record<string, string> = { Beginner: 'bg-accent', Intermediate: 'bg-sky', Advanced: 'bg-ember' };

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
  const all = myJourneys(state);
  const journeys = all.filter((j) => `${j.topic} ${j.description} ${j.difficulty}`.toLowerCase().includes(q));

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
      <PageHeader
        eyebrow="Learning history"
        icon={HistoryIcon}
        title="History"
        description="Your learning journeys by level, with completion and total marks for each."
        actions={<span className="chip !px-4 !py-2 !text-sm">{all.length === 1 ? '1 journey' : `${all.length} journeys`}</span>}
      />

      <div className="rise rise-1 sticky top-16 z-30 lg:top-4">
        <div className="group flex items-center gap-3 rounded-full border border-line/70 bg-surface/90 px-5 py-3 shadow-card backdrop-blur-xl transition focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/15">
          <Search size={18} className="text-fg-subtle group-focus-within:text-accent" />
          <input
            className="w-full bg-transparent text-sm text-fg outline-none placeholder:text-fg-subtle"
            placeholder="Search by topic, description or difficulty"
            aria-label="Search journeys"
            value={query}
            onChange={(e) => update(e.target.value)}
          />
          {query && (
            <button type="button" onClick={() => update('')} aria-label="Clear search" className="text-fg-subtle hover:text-fg"><X size={16} /></button>
          )}
          {state.preferences.voiceSearch && (
            <button type="button" onClick={voice} aria-label="Voice search" className={`flex h-9 w-9 items-center justify-center rounded-full transition ${status === 'Listening...' ? 'bg-accent text-on-accent' : 'bg-surface-2 text-fg-muted hover:text-fg'}`}>
              <Mic size={16} />
            </button>
          )}
        </div>
        {status && <p className="mt-2 px-5 text-sm text-accent" role="status">{status}</p>}
      </div>

      {LEVELS.map((level) => {
        const list = journeys.filter((j) => j.difficulty === level);
        return (
          <section key={level} className="space-y-4">
            <div className="flex items-center gap-3">
              <span className={`h-2.5 w-2.5 rounded-full ${LEVEL_TONE[level]}`} />
              <h2 className="section-title">{level}</h2>
              <span className="text-sm text-fg-subtle">{list.length}</span>
              <span className="hairline flex-1" />
            </div>
            {list.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-line px-5 py-4 text-sm text-fg-subtle">{q ? 'No journeys at this level match your search.' : 'No journeys at this level yet.'}</p>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {list.map((j) => {
                  const progress = journeyProgress(j);
                  const marks = journeyMarks(j);
                  return (
                    <Link key={j.id} to={`/journeys/${j.id}`} className="card card-interactive group flex gap-5 !p-5">
                      <Ring pct={progress.pct} size={72} stroke={7}>
                        <span className="text-sm font-bold text-fg">{progress.pct}%</span>
                      </Ring>
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="truncate font-display text-lg font-semibold text-fg">{j.topic}</div>
                          <ArrowUpRight size={18} className="shrink-0 text-fg-subtle transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent" />
                        </div>
                        <span className="chip !py-0.5 !text-[10px]">{journeyBadge(j)}</span>
                        {j.description && <p className="line-clamp-2 text-xs text-fg-muted">{j.description}</p>}
                        <div className="flex justify-between text-xs text-fg-subtle">
                          <span>{progress.done} of {progress.count} steps</span>
                          <span>Total marks <span className="font-semibold text-fg">{marks.total} / {marks.max}</span> ({marks.pct}%)</span>
                        </div>
                        <Bar value={marks.total} max={marks.max} className="!h-1.5" />
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}

      {all.length === 0 && <EmptyState icon={HistoryIcon} title="No journeys yet" text="Your journeys will be listed here once you start one." action={<Link className="btn" to="/create">Start a journey</Link>} />}
    </div>
  );
}
