import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { myJourneys, useAppState } from '../store';

export function SearchBox() {
  const state = useAppState();
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();

  const hits: { to: string; label: string }[] = [];
  if (q) {
    for (const j of myJourneys(state)) {
      if (j.topic.toLowerCase().includes(q)) hits.push({ to: `/journeys/${j.id}`, label: `Journey: ${j.topic}` });
      for (const s of j.steps) {
        if (s.title.toLowerCase().includes(q)) hits.push({ to: `/journeys/${j.id}/steps/${s.number}`, label: `Lesson: ${s.title}` });
      }
    }
  }

  return (
    <div className="relative">
      <div className="flex items-center gap-2 rounded-2xl border border-line/70 bg-canvas/50 px-3.5 py-2.5 transition focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/15">
        <Search size={15} className="text-fg-subtle" />
        <input
          className="w-full bg-transparent text-sm text-fg outline-none placeholder:text-fg-subtle"
          placeholder="Search journeys and lessons"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      {q && (
        <div className="page-enter absolute left-0 right-0 z-20 mt-2 max-h-64 overflow-y-auto rounded-2xl border border-line bg-surface p-1.5 shadow-2xl">
          {hits.length === 0 && <div className="px-3 py-2 text-xs text-fg-subtle">No matches</div>}
          {hits.slice(0, 8).map((h) => (
            <Link key={h.to + h.label} to={h.to} onClick={() => setQuery('')} className="block truncate rounded-xl px-3 py-2 text-xs font-medium text-fg transition hover:bg-accent/10 hover:text-accent">
              {h.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
