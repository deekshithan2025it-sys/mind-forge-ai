import { useEffect, useRef, useState } from 'react';
import { setState } from '../store';

// Counts time spent actively in the app. A second counts only while the tab is
// visible and the user has interacted within the last minute. Saved every 15 seconds.
const IDLE_LIMIT_MS = 60_000;

export function formatDuration(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return `${h}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}

export function ActiveTime({ email, saved }: { email: string; saved: number }) {
  const [seconds, setSeconds] = useState(saved);
  const lastActive = useRef(Date.now());
  const pending = useRef(0);

  useEffect(() => {
    const events = ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const;
    const markActive = () => {
      lastActive.current = Date.now();
    };
    events.forEach((e) => window.addEventListener(e, markActive, { passive: true }));

    const tick = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - lastActive.current > IDLE_LIMIT_MS) return;
      pending.current += 1;
      setSeconds((s) => s + 1);
    }, 1000);

    const flush = () => {
      const add = pending.current;
      if (add === 0) return;
      pending.current = 0;
      setState((s) => ({
        ...s,
        accounts: s.accounts.map((a) => (a.email === email ? { ...a, activeSeconds: (a.activeSeconds ?? 0) + add } : a)),
      }));
    };
    const saver = window.setInterval(flush, 15000);

    return () => {
      events.forEach((e) => window.removeEventListener(e, markActive));
      window.clearInterval(tick);
      window.clearInterval(saver);
      flush();
    };
  }, [email]);

  return (
    <div className="px-3 text-xs text-slate-400">
      Active time <span className="font-medium text-white">{formatDuration(seconds)}</span>
    </div>
  );
}
