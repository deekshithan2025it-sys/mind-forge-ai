import { useEffect, useRef, useState } from 'react';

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
  const r = 14;
  const len = 2 * Math.PI * r;
  return (
    <div
      role="timer"
      aria-label={`Time left ${formatClock(left)}`}
      className={`inline-flex items-center gap-3 rounded-full border py-1.5 pl-1.5 pr-4 text-sm transition ${warning ? 'border-danger/50 bg-danger/10 text-danger' : 'border-line bg-surface-2/70 text-fg'}`}
    >
      <svg viewBox="0 0 36 36" className="h-9 w-9 -rotate-90" aria-hidden="true">
        <circle cx="18" cy="18" r={r} fill="none" strokeWidth="4" className="stroke-surface-2" />
        <circle
          cx="18"
          cy="18"
          r={r}
          fill="none"
          strokeWidth="4"
          strokeLinecap="round"
          stroke={warning ? 'rgb(var(--danger))' : 'rgb(var(--accent))'}
          strokeDasharray={len}
          strokeDashoffset={len * (1 - left / seconds)}
          className="transition-[stroke-dashoffset] duration-1000 ease-linear"
        />
      </svg>
      <span className="flex flex-col leading-tight">
        <span className="text-[10px] font-bold uppercase tracking-wider opacity-70">Time left</span>
        <span className="font-mono text-base font-semibold tabular-nums">{formatClock(left)}</span>
      </span>
    </div>
  );
}
