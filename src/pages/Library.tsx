import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Trash2 } from 'lucide-react';
import { myStepsWith, setState, useAppState } from '../store';
import { createRemoteReminder, deleteRemoteReminder, reportSyncError } from '../services/sync';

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

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-fg">Library</h1>
        <p className="mt-1 text-fg-muted">Your bookmarks, notes and reminders in one place.</p>
      </header>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-fg">Bookmarks</h2>
        {bookmarks.length === 0 && <div className="card text-sm text-fg-muted">Bookmark a lesson to find it here.</div>}
        {bookmarks.map(({ journey, step }) => (
          <Link key={journey.id + step.id} to={`/journeys/${journey.id}/steps/${step.number}`} className="card block !p-4 transition hover:border-accent/50">
            <div className="text-xs text-accent">{journey.topic}</div>
            <div className="text-sm text-fg">{step.title}</div>
          </Link>
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-fg">Reminders</h2>
        <form onSubmit={addReminder} className="card grid gap-3 md:grid-cols-[1fr_auto_auto]">
          <input className="input" placeholder="What do you need to do?" value={title} onChange={(e) => setTitle(e.target.value)} />
          <input className="input" type="datetime-local" min={now} value={at} onChange={(e) => setAt(e.target.value)} />
          <button className="btn" type="submit"><Bell size={16} />Add reminder</button>
        </form>
        {reminders.map((r) => {
          const due = r.at <= now;
          return (
            <div key={r.id} className="card flex items-center justify-between gap-4 !p-4">
              <div>
                <div className="text-sm text-fg">{r.title}</div>
                <div className={`text-xs ${due ? 'text-danger' : 'text-fg-muted'}`}>{new Date(r.at).toLocaleString()}{due ? ' · due' : ''}</div>
              </div>
              <button className="btn-ghost" aria-label="Delete reminder" onClick={() => void removeReminder(r.id)}>
                <Trash2 size={16} />
              </button>
            </div>
          );
        })}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-fg">Lesson notes</h2>
        {notes.length === 0 && <div className="card text-sm text-fg-muted">Notes you write in a lesson appear here.</div>}
        {notes.map(({ journey, step }) => (
          <Link key={journey.id + step.id} to={`/journeys/${journey.id}/steps/${step.number}`} className="card block !p-4 transition hover:border-accent/50">
            <div className="text-xs text-accent">{journey.topic}</div>
            <div className="text-sm text-fg">{step.title}</div>
            <p className="mt-1 line-clamp-2 text-xs text-fg-muted">{step.notes}</p>
          </Link>
        ))}
      </section>
    </div>
  );
}
