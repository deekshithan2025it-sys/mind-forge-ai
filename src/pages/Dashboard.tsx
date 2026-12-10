import { Link } from 'react-router-dom';
import { ArrowRight, Award, Bell, Bookmark, BookOpen, Mic, Plus, Trophy } from 'lucide-react';
import { currentAccount, myInterviews, myJourneys, myStepsWith, useAppState } from '../store';
import { journeyCertificateEligible, journeyCompleted, journeyMarks, journeyProgress } from '../services/completion';

const RING_RADIUS = 44;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

function ProgressRing({ pct, caption }: { pct: number; caption: string }) {
  return (
    <div className="flex items-center gap-5">
      <div className="relative h-28 w-28 shrink-0">
        <svg viewBox="0 0 110 110" className="h-full w-full -rotate-90" aria-hidden="true">
          <defs>
            <linearGradient id="dashboard-ring" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="rgb(var(--accent))" />
              <stop offset="1" stopColor="rgb(var(--accent-strong))" />
            </linearGradient>
          </defs>
          <circle cx="55" cy="55" r={RING_RADIUS} fill="none" strokeWidth="9" className="stroke-surface-2" />
          <circle
            cx="55"
            cy="55"
            r={RING_RADIUS}
            fill="none"
            strokeWidth="9"
            strokeLinecap="round"
            stroke="url(#dashboard-ring)"
            strokeDasharray={RING_LENGTH}
            strokeDashoffset={RING_LENGTH * (1 - pct / 100)}
            className="transition-[stroke-dashoffset] duration-700"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center text-2xl font-bold text-fg">{pct}%</div>
      </div>
      <div>
        <div className="text-sm font-semibold text-fg">Overall progress</div>
        <div className="text-sm text-fg-muted">{caption}</div>
      </div>
    </div>
  );
}

function SectionHeader({ title, to, label }: { title: string; to?: string; label?: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-lg font-semibold text-fg">{title}</h2>
      {to && label && (
        <Link to={to} className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline">
          {label}<ArrowRight size={14} />
        </Link>
      )}
    </div>
  );
}

function Bar({ value, max }: { value: number; max: number }) {
  const pct = max === 0 ? 0 : Math.min(100, Math.round((value / max) * 100));
  return (
    <div className="h-2 overflow-hidden rounded-full bg-surface-2">
      <div className="h-full rounded-full bg-gradient-to-r from-accent to-accent-strong transition-[width] duration-700" style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Dashboard() {
  const state = useAppState();
  const acc = currentAccount(state);
  const journeys = myJourneys(state);
  const entries = myStepsWith(state);
  const journeysCompleted = journeys.filter(journeyCompleted).length;
  const certificates = journeys.filter(journeyCertificateEligible).length;
  const totalMarks = journeys.reduce((sum, j) => sum + journeyMarks(j).total, 0);
  const bookmarks = entries.filter((e) => e.step.bookmarked).length;
  const reminders = state.reminders.filter((r) => r.ownerEmail === state.session).length;
  const completedInterviews = myInterviews(state).filter((r) => r.completedAt);

  const overall = journeys.length === 0 ? 0 : Math.round(journeys.reduce((sum, j) => sum + journeyProgress(j).pct, 0) / journeys.length);
  const inProgress = journeys
    .filter((j) => !journeyCompleted(j))
    .sort((a, b) => journeyProgress(b).pct - journeyProgress(a).pct)
    .slice(0, 3);
  const assessed = journeys.filter((j) => j.finalScore !== undefined);
  const recent = [...journeys].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 4);

  const stats = [
    { label: 'Journeys', value: journeys.length, icon: BookOpen },
    { label: 'Total marks', value: totalMarks, icon: Trophy },
    { label: 'Certificates', value: certificates, icon: Award },
    { label: 'Bookmarks', value: bookmarks, icon: Bookmark },
    { label: 'Reminders', value: reminders, icon: Bell },
  ];

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-3xl border border-line bg-gradient-to-br from-surface via-surface to-surface-2 p-6 shadow-card sm:p-8">
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-accent/20 blur-3xl" />
        <div className="relative grid gap-8 md:grid-cols-[1fr_auto] md:items-center">
          <div className="space-y-4">
            <p className="eyebrow">Welcome back</p>
            <h1 className="text-3xl font-bold tracking-tight text-fg sm:text-4xl">Hello, {acc?.name}</h1>
            <p className="max-w-xl text-fg-muted">Your learning progress, calculated from your own journeys.</p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link to="/create" className="btn"><Plus size={16} />New Journey</Link>
              <Link to="/interview" className="btn-secondary"><Mic size={16} />Practise an interview</Link>
            </div>
          </div>
          <ProgressRing pct={overall} caption={`${journeysCompleted} of ${journeys.length} journeys completed`} />
        </div>
      </section>

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-5" aria-label="Summary">
        {stats.map(({ label, value, icon: Icon }) => (
          <div key={label} className="card-interactive !p-5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/15 text-accent">
              <Icon size={18} />
            </span>
            <div className="mt-4 text-2xl font-bold text-fg">{value}</div>
            <div className="text-xs text-fg-muted">{label}</div>
          </div>
        ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card space-y-4 lg:col-span-2">
          <SectionHeader title="Current learning" to="/library" label="Open library" />
          {inProgress.length === 0 ? (
            <div className="rounded-xl border border-dashed border-line p-6 text-center">
              <p className="text-fg">No journeys in progress.</p>
              <p className="mt-1 text-sm text-fg-muted">Start a journey to see your next lesson here.</p>
              <Link to="/create" className="btn mt-4"><Plus size={16} />Start a journey</Link>
            </div>
          ) : (
            inProgress.map((j) => {
              const next = j.steps.find((s) => s.status !== 'completed');
              const { pct, done, count } = journeyProgress(j);
              return (
                <Link key={j.id} to={`/journeys/${j.id}`} className="card-interactive group block !p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-fg">{j.topic}</div>
                      <div className="truncate text-sm text-fg-muted">{next ? `Next: ${next.title}` : 'Final assessment ready'}</div>
                    </div>
                    <span className="shrink-0 text-sm font-semibold text-fg">{pct}%</span>
                  </div>
                  <div className="mt-3"><Bar value={done} max={count} /></div>
                </Link>
              );
            })
          )}
        </section>

        <div className="space-y-6">
          <section className="card space-y-4">
            <SectionHeader title="Interview preparation" />
            <p className="text-sm text-fg-muted">
              {completedInterviews.length === 0
                ? 'Practise with a mock interview and get a report on each answer.'
                : `You have completed ${completedInterviews.length} mock ${completedInterviews.length === 1 ? 'interview' : 'interviews'}.`}
            </p>
            <div className="flex flex-wrap gap-2">
              <Link to="/interview" className="btn"><Mic size={16} />Start</Link>
              {completedInterviews.length > 0 && <Link to="/interview/history" className="btn-secondary">History</Link>}
            </div>
          </section>

          <section className="card space-y-4">
            <SectionHeader title="Assessment performance" />
            {assessed.length === 0 ? (
              <p className="text-sm text-fg-muted">Your final assessment results will appear here.</p>
            ) : (
              assessed.map((j) => (
                <div key={j.id} className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="truncate text-fg">{j.topic}</span>
                    <span className="shrink-0 text-fg-muted">{j.finalScore}/20 MCQ</span>
                  </div>
                  <Bar value={j.finalScore ?? 0} max={20} />
                </div>
              ))
            )}
          </section>
        </div>
      </div>

      <section className="card space-y-4">
        <SectionHeader title="Recent activity" to="/history" label="Full history" />
        {recent.length === 0 ? (
          <p className="text-sm text-fg-muted">Journeys you create will be listed here.</p>
        ) : (
          <ul className="divide-y divide-line">
            {recent.map((j) => (
              <li key={j.id}>
                <Link to={`/journeys/${j.id}`} className="flex items-center justify-between gap-4 py-3 transition hover:text-accent">
                  <span className="truncate text-fg">{j.topic}</span>
                  <span className="shrink-0 text-xs text-fg-subtle">Started {new Date(j.createdAt).toLocaleDateString()}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
