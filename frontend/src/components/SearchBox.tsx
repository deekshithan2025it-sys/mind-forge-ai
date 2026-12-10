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
    <div className="relative px-1">
      <div className="flex items-center gap-2 rounded-xl border border-line bg-canvas px-3 py-2">
        <Search size={15} className="text-fg-subtle" />
        <input
          className="w-full bg-transparent text-sm text-fg outline-none placeholder:text-fg-subtle"
          placeholder="Search journeys and lessons"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      {q && (
        <div className="absolute left-1 right-1 z-10 mt-1 max-h-64 overflow-y-auto rounded-xl border border-line bg-surface p-1 shadow-xl">
          {hits.length === 0 && <div className="px-3 py-2 text-xs text-fg-subtle">No matches</div>}
          {hits.slice(0, 8).map((h) => (
            <Link key={h.to + h.label} to={h.to} onClick={() => setQuery('')} className="block truncate rounded-lg px-3 py-2 text-xs text-fg hover:bg-surface-2">
              {h.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
