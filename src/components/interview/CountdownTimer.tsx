import { useEffect, useRef, useState } from 'react';
import { Clock } from 'lucide-react';

export function formatClock(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

// Counts down once per second and calls onExpire when it reaches zero.
// Remount it (use a key) to restart it for another question.
export function CountdownTimer({ seconds, onExpire }: { seconds: number; onExpire: () => void }) {
  const [left, setLeft] = useState(seconds);
  const expireRef = useRef(onExpire);
  expireRef.current = onExpire;

  useEffect(() => {
    if (left <= 0) {
      expireRef.current();
      return;
    }
    const id = window.setTimeout(() => setLeft((l) => l - 1), 1000);
    return () => window.clearTimeout(id);
  }, [left]);

  const warning = left <= 20;
  return (
    <div
      role="timer"
      aria-label={`Time left ${formatClock(left)}`}
      className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm ${warning ? 'border-red-500/50 text-red-300' : 'border-white/10 text-slate-200'}`}
    >
      <Clock size={16} />
      Time left <span className="font-semibold tabular-nums">{formatClock(left)}</span>
    </div>
  );
}
