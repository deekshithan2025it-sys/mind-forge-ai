import { Link } from 'react-router-dom';
import { BookOpen } from 'lucide-react';
import type { SourceRef } from '../types';

const KIND: Record<string, string> = {
  journey: 'Your journey',
  course: 'Course library',
  interview: 'Interview bank',
  help: 'MindForge AI guide',
};

// The sources an AI answer cited, numbered as in the answer. Lesson sources link to the lesson.
export function SourceList({ sources }: { sources?: SourceRef[] }) {
  if (!sources || sources.length === 0) return null;
  return (
    <div className="mt-3 border-t border-line/60 pt-2">
      <p className="mb-1 flex items-center gap-1.5 text-[0.7rem] font-bold uppercase tracking-wider text-fg-subtle">
        <BookOpen size={12} />Sources
      </p>
      <ol className="space-y-1 text-xs text-fg-muted">
        {sources.map((s) => (
          <li key={s.n} className="flex gap-1.5">
            <span className="shrink-0 font-semibold text-accent">[{s.n}]</span>
            {s.journeyId && s.step ? (
              <Link className="underline decoration-line underline-offset-2 hover:text-accent" to={`/journeys/${s.journeyId}/steps/${s.step}`}>
                {s.title}
              </Link>
            ) : (
              <span>
                {s.title}
                <span className="text-fg-subtle"> · {KIND[s.kind] ?? s.kind}</span>
              </span>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
