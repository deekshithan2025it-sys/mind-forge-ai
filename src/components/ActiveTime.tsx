import { useEffect, useRef, useState } from 'react';
import { setState } from '../store';
import { pushActivity } from '../services/sync';

// Counts time spent actively in the app. A second counts only while the tab is
// visible and the user has interacted within the last minute. Saved to the server
// every 15 seconds, and when the tab is hidden or the app closes.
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
      pushActivity(add).then((total) => {
        if (total === null) {
          // The save failed. Keep the seconds so the next save sends them.
          pending.current += add;
          return;
        }
        setState((s) => ({
          ...s,
          accounts: s.accounts.map((a) => (a.email === email ? { ...a, activeSeconds: total } : a)),
        }));
      });
    };
    const saver = window.setInterval(flush, 15000);
    const onHidden = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    document.addEventListener('visibilitychange', onHidden);

    return () => {
      events.forEach((e) => window.removeEventListener(e, markActive));
      document.removeEventListener('visibilitychange', onHidden);
      window.clearInterval(tick);
      window.clearInterval(saver);
      flush();
    };
  }, [email]);

  return (
    <div className="px-3 text-[11px] text-fg-subtle">
      Active time <span className="font-semibold text-accent" data-no-translate>{formatDuration(seconds)}</span>
    </div>
  );
}
