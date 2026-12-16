import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Award, Bell, Bookmark, BookOpen, Clock, Compass, Flame, Mic, Play, Plus, Target, Trophy } from 'lucide-react';
import { currentAccount, myInterviews, myJourneys, myStepsWith, useAppState } from '../store';
import { journeyCertificateEligible, journeyCompleted, journeyMarks, journeyProgress } from '../services/completion';
import { Bar, EmptyState, Ring, SectionTitle, Stat } from '../components/ui';
import type { Journey } from '../types';

// Starting points for a new journey. They only pre-fill the topic box; nothing is created until the student confirms.
const IDEAS = ['Python', 'Data Analysis', 'Web Development', 'Machine Learning', 'Public Speaking', 'Digital Marketing', 'SQL', 'UI Design'];

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

/** Compact lesson path: one dot per lesson, filled when completed. */
function StepDots({ journey }: { journey: Journey }) {
  return (
    <div className="flex items-center gap-1" aria-hidden="true">
      {journey.steps.map((s) => (
        <span
          key={s.id}
          className={`h-1.5 flex-1 rounded-full ${s.status === 'completed' ? 'bg-accent' : s.status === 'in_progress' ? 'bg-accent/40' : 'bg-surface-2'}`}
        />
      ))}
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
  const bookmarked = entries.filter((e) => e.step.bookmarked);
  const myReminders = state.reminders.filter((r) => r.ownerEmail === state.session).sort((a, b) => a.at.localeCompare(b.at));
  const completedInterviews = myInterviews(state).filter((r) => r.completedAt);
  const lessonsDone = entries.filter((e) => e.step.status === 'completed').length;

  const overall = journeys.length === 0 ? 0 : Math.round(journeys.reduce((sum, j) => sum + journeyProgress(j).pct, 0) / journeys.length);
  const inProgress = journeys
    .filter((j) => !journeyCompleted(j) && !j.closed)
    .sort((a, b) => journeyProgress(b).pct - journeyProgress(a).pct);
  const assessed = journeys.filter((j) => j.finalScore !== undefined);
  const recent = [...journeys].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5);

  const focus = inProgress[0];
  const focusStep = focus?.steps.find((s) => s.status !== 'completed');
  const continueTo = focus ? (focusStep ? `/journeys/${focus.id}/steps/${focusStep.number}` : `/journeys/${focus.id}/final`) : '/create';
  const firstName = acc?.name.trim().split(/\s+/)[0] ?? '';
  const now = new Date().toISOString().slice(0, 16);

  return (
    <div className="space-y-8">
      {/* ---------- Greeting ---------- */}
      <header className="rise flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-fg-subtle">{greeting()}</p>
          <h1 className="page-title mt-0.5">Hello, {firstName} 👋</h1>
          <p className="mt-1 text-[0.94rem] text-fg-muted">
            {focus ? 'Here is where you left off and what comes next.' : 'Pick any topic and Mind Forge AI turns it into a ten-lesson journey with practice, checkpoints and a certificate.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/create" className="btn-secondary"><Plus size={16} />New journey</Link>
          <Link to="/interview" className="btn-secondary"><Mic size={16} />Practise interview</Link>
        </div>
      </header>

      {/* ---------- Continue learning + overall progress ---------- */}
      <section className="rise grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <div className="card flex flex-col gap-5 !p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="eyebrow"><Play size={13} className="fill-current" />{focus ? 'Continue learning' : 'Get started'}</p>
              <h2 className="mt-1.5 truncate font-display text-xl font-bold text-fg">{focus ? focus.topic : 'Start your first learning journey'}</h2>
              <p className="mt-1 text-sm text-fg-muted">
                {focus
                  ? focusStep ? <>Up next: <span className="font-medium text-fg">{focusStep.title}</span></> : 'Your final assessment is ready.'
                  : 'Choose a topic, a level and a learning style. Your roadmap is ready in seconds.'}
              </p>
            </div>
            {focus && <span className="chip shrink-0">{focus.difficulty}</span>}
          </div>
          {focus && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-medium text-fg-subtle">
                <span>{journeyProgress(focus).done} of {journeyProgress(focus).count} lessons</span>
                <span className="text-fg">{journeyProgress(focus).pct}%</span>
              </div>
              <StepDots journey={focus} />
            </div>
          )}
          <div className="mt-auto">
            <Link to={continueTo} className="btn group">
              {focus ? <Play size={15} className="fill-current" /> : <Plus size={16} />}
              {focus ? 'Continue learning' : 'Start your first journey'}
              <ArrowRight size={16} className="transition group-hover:translate-x-0.5" />
            </Link>
          </div>
        </div>

        <div className="card flex items-center gap-6 !p-6">
          <Ring pct={overall} size={112} stroke={9}>
            <span className="font-display text-2xl font-bold text-fg">{overall}%</span>
            <span className="text-[11px] font-medium text-fg-subtle">overall</span>
          </Ring>
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-xs text-fg-subtle">Journeys completed</dt>
              <dd className="font-display text-xl font-bold text-fg">{journeysCompleted}<span className="text-sm font-medium text-fg-subtle"> / {journeys.length}</span></dd>
            </div>
            <div>
              <dt className="text-xs text-fg-subtle">Lessons finished</dt>
              <dd className="font-display text-xl font-bold text-fg">{lessonsDone}</dd>
            </div>
          </dl>
        </div>
      </section>

      {/* ---------- Stats ---------- */}
      <section className="rise rise-1 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5" aria-label="Summary">
        <Stat icon={BookOpen} label="Journeys" value={journeys.length} />
        <Stat icon={Trophy} label="Total marks" value={totalMarks} tone="ember" />
        <Stat icon={Award} label="Certificates" value={certificates} tone="sky" />
        <Stat icon={Bookmark} label="Bookmarks" value={bookmarked.length} />
        <Stat icon={Bell} label="Reminders" value={myReminders.length} tone="ember" />
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* ---------- Current learning ---------- */}
        <section className="rise rise-2 space-y-4 lg:col-span-2">
          <SectionTitle title="Current learning" icon={Target} to="/history" label="All journeys" />
          {inProgress.length === 0 ? (
            <EmptyState
              icon={Compass}
              title="No journeys in progress"
              text="Start a journey and your next lesson will wait for you here."
              action={<Link to="/create" className="btn"><Plus size={16} />Start a journey</Link>}
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {inProgress.slice(0, 4).map((j, i) => {
                const next = j.steps.find((s) => s.status !== 'completed');
                const { pct, done, count } = journeyProgress(j);
                return (
                  <Link
                    key={j.id}
                    to={`/journeys/${j.id}`}
                    className={`card card-interactive group flex flex-col gap-4 !p-5 ${i === 0 && inProgress.length % 2 === 1 ? 'sm:col-span-2' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="chip mb-2">{j.difficulty}</div>
                        <div className="truncate font-display text-lg font-semibold text-fg">{j.topic}</div>
                      </div>
                      <Ring pct={pct} size={56} stroke={6}>
                        <span className="text-xs font-bold text-fg">{pct}%</span>
                      </Ring>
                    </div>
                    <StepDots journey={j} />
                    <div className="mt-auto flex items-center justify-between gap-3 text-sm">
                      <span className="min-w-0 truncate text-fg-muted">
                        {next ? <><span className="text-fg-subtle">Next · </span>{next.title}</> : 'Final assessment ready'}
                      </span>
                      <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-fg-subtle">
                        {done}/{count}
                        <ArrowUpRight size={16} className="text-accent transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}

          {/* Recent activity */}
          <div className="card !p-5">
            <SectionTitle title="Recent activity" icon={Clock} to="/history" label="Full history" />
            {recent.length === 0 ? (
              <p className="mt-4 text-sm text-fg-subtle">Journeys you create will be listed here.</p>
            ) : (
              <ol className="relative mt-5 space-y-1 before:absolute before:bottom-3 before:left-[11px] before:top-3 before:w-px before:bg-line">
                {recent.map((j) => {
                  const p = journeyProgress(j).pct;
                  return (
                    <li key={j.id}>
                      <Link to={`/journeys/${j.id}`} className="group relative flex items-center gap-4 rounded-2xl py-2 pl-0 pr-2 transition hover:bg-surface-2/50">
                        <span className={`relative z-10 ml-[5px] h-3.5 w-3.5 shrink-0 rounded-full border-2 border-surface ${p === 100 ? 'bg-accent' : 'bg-accent/40'}`} />
                        <span className="min-w-0 flex-1 truncate text-sm font-medium text-fg group-hover:text-accent">{j.topic}</span>
                        <span className="hidden w-24 sm:block"><Bar value={p} max={100} className="!h-1.5" /></span>
                        <span className="shrink-0 text-xs text-fg-subtle">{new Date(j.createdAt).toLocaleDateString()}</span>
                      </Link>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        </section>

        {/* ---------- Side column ---------- */}
        <div className="rise rise-3 space-y-6">
          <section className="relative overflow-hidden rounded-2xl border border-line bg-surface p-6 shadow-card">
            
            <div className="relative space-y-4">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/10 text-accent"><Mic size={19} /></span>
              <div>
                <h2 className="section-title">Interview room</h2>
                <p className="mt-1 text-sm text-fg-muted">
                  {completedInterviews.length === 0
                    ? 'Practise with a voice interviewer and get a report on every answer.'
                    : `You have completed ${completedInterviews.length} mock ${completedInterviews.length === 1 ? 'interview' : 'interviews'}.`}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link to="/interview" className="btn-ember"><Mic size={16} />Start</Link>
                {completedInterviews.length > 0 && <Link to="/interview/history" className="btn-ghost">History</Link>}
              </div>
            </div>
          </section>

          <section className="card space-y-4 !p-5">
            <SectionTitle title="Assessments" icon={Flame} />
            {assessed.length === 0 ? (
              <p className="text-sm text-fg-subtle">Your final assessment results will appear here.</p>
            ) : (
              assessed.map((j) => (
                <div key={j.id} className="space-y-2">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="truncate font-medium text-fg">{j.topic}</span>
                    <span className="shrink-0 text-xs font-semibold text-fg-subtle">{j.finalScore}/20 MCQ</span>
                  </div>
                  <Bar value={j.finalScore ?? 0} max={20} />
                </div>
              ))
            )}
          </section>

          <section className="card space-y-3 !p-5">
            <SectionTitle title="Up next" icon={Bell} to="/library" label="Library" />
            {myReminders.length === 0 && bookmarked.length === 0 ? (
              <p className="text-sm text-fg-subtle">Reminders and bookmarked lessons show up here.</p>
            ) : (
              <ul className="space-y-2">
                {myReminders.slice(0, 3).map((r) => (
                  <li key={r.id} className="flex items-center gap-3 rounded-xl bg-surface-2/70 px-3 py-2.5">
                    <Bell size={14} className={r.at <= now ? 'text-danger' : 'text-ember'} />
                    <span className="min-w-0 flex-1 truncate text-sm text-fg">{r.title}</span>
                    <span className={`shrink-0 text-[11px] ${r.at <= now ? 'font-semibold text-danger' : 'text-fg-subtle'}`}>{r.at <= now ? 'Due' : new Date(r.at).toLocaleDateString()}</span>
                  </li>
                ))}
                {bookmarked.slice(0, 3).map(({ journey, step }) => (
                  <li key={journey.id + step.id}>
                    <Link to={`/journeys/${journey.id}/steps/${step.number}`} className="flex items-center gap-3 rounded-xl bg-surface-2/70 px-3 py-2.5 transition hover:bg-accent/10">
                      <Bookmark size={14} className="fill-accent text-accent" />
                      <span className="min-w-0 flex-1 truncate text-sm text-fg">{step.title}</span>
                      <span className="max-w-[40%] shrink-0 truncate text-[11px] text-fg-subtle">{journey.topic}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      {/* ---------- Explore ---------- */}
      <section className="rise rise-4 relative overflow-hidden rounded-2xl border border-line bg-surface p-6 shadow-card">
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-md">
            <p className="eyebrow"><Compass size={13} />Explore</p>
            <h2 className="section-title mt-1">What do you want to learn next?</h2>
            <p className="mt-1 text-sm text-fg-muted">Pick an idea to pre-fill a new journey, or type your own topic.</p>
          </div>
          <Link to="/create" className="btn-secondary"><Plus size={16} />Your own topic</Link>
        </div>
        <div className="relative mt-6 flex flex-wrap gap-2">
          {IDEAS.map((t) => (
            <Link key={t} to={`/create?topic=${encodeURIComponent(t)}`} className="group inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-1.5 text-sm font-medium text-fg-muted transition hover:border-accent/50 hover:bg-accent/[0.05] hover:text-accent">
              {t}
              <ArrowUpRight size={14} className="text-fg-subtle transition group-hover:text-accent" />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
