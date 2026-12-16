import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Bell, BellRing, Bookmark, CalendarClock, Library as LibraryIcon, NotebookPen, Plus, Trash2 } from 'lucide-react';
import { myStepsWith, setState, useAppState } from '../store';
import { createRemoteReminder, deleteRemoteReminder, reportSyncError } from '../services/sync';
import { EmptyState, PageHeader, SectionTitle } from '../components/ui';

type Tab = 'bookmarks' | 'reminders' | 'notes';

export function Library() {
  const state = useAppState();
  const entries = myStepsWith(state);
  const bookmarks = entries.filter((e) => e.step.bookmarked);
  const notes = entries.filter((e) => e.step.notes && e.step.notes.trim());
  const reminders = state.reminders
    .filter((r) => r.ownerEmail === state.session)
    .sort((a, b) => a.at.localeCompare(b.at));
  const [title, setTitle] = useState('');
  const [at, setAt] = useState('');
  const [tab, setTab] = useState<Tab>('bookmarks');
  const now = new Date().toISOString().slice(0, 16);

  async function addReminder(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || !at) return;
    try {
      const saved = await createRemoteReminder(state.session ?? '', title.trim(), at);
      setState((s) => ({ ...s, reminders: [...s.reminders, saved] }));
      setTitle('');
      setAt('');
    } catch {
      reportSyncError('Could not save the reminder. Check your connection and try again.');
    }
  }

  async function removeReminder(id: string) {
    try {
      await deleteRemoteReminder(id);
      setState((s) => ({ ...s, reminders: s.reminders.filter((x) => x.id !== id) }));
    } catch {
      reportSyncError('Could not delete the reminder. Check your connection and try again.');
    }
  }

  const TABS: { id: Tab; label: string; icon: typeof Bell; count: number }[] = [
    { id: 'bookmarks', label: 'Bookmarks', icon: Bookmark, count: bookmarks.length },
    { id: 'reminders', label: 'Reminders', icon: Bell, count: reminders.length },
    { id: 'notes', label: 'Lesson notes', icon: NotebookPen, count: notes.length },
  ];

  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Your collection" icon={LibraryIcon} title="Library" description="Your bookmarks, notes and reminders in one place." />

      {/* Shelf tabs */}
      <div role="tablist" aria-label="Library sections" className="rise rise-1 grid gap-3 sm:grid-cols-3">
        {TABS.map(({ id, label, icon: Icon, count }) => {
          const on = tab === id;
          return (
            <button
              key={id}
              role="tab"
              aria-selected={on}
              onClick={() => setTab(id)}
              className={`group relative flex items-center gap-4 overflow-hidden rounded-2xl border p-5 text-left transition duration-300 ${on ? 'border-accent/60 bg-accent/10 shadow-glow' : 'border-line/70 bg-surface/60 hover:-translate-y-0.5 hover:border-accent/40'}`}
            >
              <span className={`flex h-12 w-12 items-center justify-center rounded-2xl transition ${on ? 'bg-accent text-on-accent' : 'bg-surface-2 text-fg-muted group-hover:text-accent'}`}>
                <Icon size={20} />
              </span>
              <div>
                <div className="font-display text-2xl font-semibold leading-none text-fg">{count}</div>
                <div className="mt-1 text-sm font-semibold text-fg-muted">{label}</div>
              </div>
            </button>
          );
        })}
      </div>

      {tab === 'bookmarks' && (
        <section key="b" className="page-enter space-y-4" role="tabpanel">
          <SectionTitle title="Bookmarked lessons" icon={Bookmark} />
          {bookmarks.length === 0 ? (
            <EmptyState icon={Bookmark} title="No bookmarks yet" text="Bookmark a lesson to find it here." />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {bookmarks.map(({ journey, step }) => (
                <Link key={journey.id + step.id} to={`/journeys/${journey.id}/steps/${step.number}`} className="card card-interactive group flex flex-col gap-3 !p-5">
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/15 font-display font-semibold text-accent">{step.number}</span>
                    <Bookmark size={18} className="fill-accent text-accent" />
                  </div>
                  <div className="font-semibold leading-snug text-fg">{step.title}</div>
                  <div className="mt-auto flex items-center justify-between gap-2 text-xs text-fg-subtle">
                    <span className="truncate">{journey.topic}</span>
                    <ArrowUpRight size={16} className="shrink-0 text-accent transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}

      {tab === 'reminders' && (
        <section key="r" className="page-enter space-y-4" role="tabpanel">
          <SectionTitle title="Reminders" icon={CalendarClock} />
          <form onSubmit={addReminder} className="card grid gap-3 !p-4 md:grid-cols-[1fr_auto_auto] md:items-center">
            <input className="input" placeholder="What do you need to do?" aria-label="Reminder" value={title} onChange={(e) => setTitle(e.target.value)} />
            <input className="input" type="datetime-local" aria-label="Date and time" min={now} value={at} onChange={(e) => setAt(e.target.value)} />
            <button className="btn" type="submit" disabled={!title.trim() || !at}><Plus size={16} />Add reminder</button>
          </form>
          {reminders.length === 0 ? (
            <EmptyState icon={Bell} title="No reminders" text="Add one above to plan your next study session." />
          ) : (
            <ol className="space-y-3">
              {reminders.map((r) => {
                const due = r.at <= now;
                const d = new Date(r.at);
                return (
                  <li key={r.id} className={`card page-enter flex items-center gap-4 !p-4 ${due ? '!border-danger/40' : ''}`}>
                    <div className={`flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl ${due ? 'bg-danger/15 text-danger' : 'bg-ember/15 text-ember'}`}>
                      <span className="text-[10px] font-bold uppercase">{d.toLocaleDateString(undefined, { month: 'short' })}</span>
                      <span className="font-display text-xl font-semibold leading-none">{d.getDate()}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-semibold text-fg">{r.title}</div>
                      <div className={`flex items-center gap-1.5 text-xs ${due ? 'font-semibold text-danger' : 'text-fg-muted'}`}>
                        {due && <BellRing size={12} />}
                        {d.toLocaleString()}{due ? ' · due' : ''}
                      </div>
                    </div>
                    <button className="icon-btn hover:!border-danger/50 hover:!text-danger" aria-label="Delete reminder" onClick={() => void removeReminder(r.id)}>
                      <Trash2 size={16} />
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      )}

      {tab === 'notes' && (
        <section key="n" className="page-enter space-y-4" role="tabpanel">
          <SectionTitle title="Lesson notes" icon={NotebookPen} />
          {notes.length === 0 ? (
            <EmptyState icon={NotebookPen} title="No notes yet" text="Notes you write in a lesson appear here." />
          ) : (
            <div className="columns-1 gap-4 sm:columns-2 xl:columns-3">
              {notes.map(({ journey, step }) => (
                <Link key={journey.id + step.id} to={`/journeys/${journey.id}/steps/${step.number}`} className="card card-interactive mb-4 block break-inside-avoid !p-5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-accent">{journey.topic}</div>
                  <div className="mt-1 font-semibold text-fg">{step.title}</div>
                  <p className="mt-3 line-clamp-6 whitespace-pre-line border-l-2 border-ember/50 pl-3 text-sm text-fg-muted">{step.notes}</p>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
