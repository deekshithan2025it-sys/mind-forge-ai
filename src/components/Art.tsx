/*
 * Mind Forge AI brand.
 * The symbol is an open book whose two pages rise like a path, with a four-point spark of
 * insight above the spine: learning (book), growth (rising pages) and intelligence (spark).
 * Every element is aria-hidden; the wordmark carries the accessible name where needed.
 */

export const PAGE_L = 'M20 31 C15.5 28.2 11 27.4 6 27.8 V12.6 C11 12.1 15.5 13.2 20 16.4 Z';
export const PAGE_R = 'M20 31 C24.5 28.2 29 27.4 34 27.8 V12.6 C29 12.1 24.5 13.2 20 16.4 Z';
export const SPARK = 'M20 2.6 Q20.9 6.6 24.6 7.5 Q20.9 8.4 20 12.4 Q19.1 8.4 15.4 7.5 Q19.1 6.6 20 2.6 Z';

/** variant "icon" = app icon (symbol on a cobalt tile); "symbol" = the bare mark. */
export function LogoMark({ size = 36, variant = 'icon' }: { size?: number; variant?: 'icon' | 'symbol' }) {
  if (variant === 'symbol') {
    return (
      <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
        <path d={PAGE_L} fill="rgb(var(--accent))" />
        <path d={PAGE_R} fill="rgb(var(--accent))" opacity="0.55" />
        <path d={SPARK} fill="rgb(var(--ember))" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <rect width="40" height="40" rx="10" fill="rgb(var(--accent))" />
      <g transform="translate(5.6 6.2) scale(0.72)">
        <path d={PAGE_L} fill="#fff" />
        <path d={PAGE_R} fill="#fff" opacity="0.72" />
        <path d={SPARK} fill="#FDBA4D" />
      </g>
    </svg>
  );
}

export function Wordmark({ className = '' }: { className?: string }) {
  return (
    <span className={`font-display text-[1.05rem] font-bold text-fg ${className}`}>
      Mind Forge <span className="text-accent">AI</span>
    </span>
  );
}

/** Symbol + wordmark lockup. */
export function Logo({ size = 32 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark size={size} />
      <Wordmark />
    </span>
  );
}

/** Flat illustration for the sign-in panel: a learning path of milestones rising from an open book. */
export function Constellation({ className = '' }: { className?: string }) {
  const steps = [
    { x: 120, y: 380, done: true },
    { x: 230, y: 300, done: true },
    { x: 340, y: 240, done: false },
    { x: 450, y: 150, done: false },
  ];
  return (
    <svg viewBox="0 0 580 520" className={className} aria-hidden="true">
      <path d="M60 440 C 140 440, 150 380, 230 300 S 380 240, 450 150 S 520 80, 540 70" fill="none" stroke="rgb(var(--fg) / 0.12)" strokeWidth="3" strokeDasharray="2 10" strokeLinecap="round" />
      <path d="M60 440 C 140 440, 150 380, 230 300 S 300 260, 340 240" fill="none" stroke="rgb(var(--accent))" strokeWidth="3" strokeLinecap="round" />
      {steps.map((p) => (
        <g key={p.x}>
          <circle cx={p.x} cy={p.y} r="18" fill="rgb(var(--surface))" stroke={p.done ? 'rgb(var(--accent))' : 'rgb(var(--line))'} strokeWidth="3" />
          {p.done && <path d={`M${p.x - 7} ${p.y} l5 5 l9 -10`} fill="none" stroke="rgb(var(--accent))" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />}
        </g>
      ))}
      <g transform="translate(470 30) scale(2.2)">
        <path d={PAGE_L} fill="rgb(var(--accent))" />
        <path d={PAGE_R} fill="rgb(var(--accent))" opacity="0.55" />
        <path d={SPARK} fill="rgb(var(--ember))" />
      </g>
    </svg>
  );
}

/** Small rising-path illustration used in the dashboard. */
export function SummitPath({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 320 220" className={className} aria-hidden="true">
      <path d="M10 200 C 70 200, 70 140, 130 140 S 190 80, 240 80 S 290 30, 310 20" fill="none" stroke="rgb(var(--fg) / 0.1)" strokeWidth="3" strokeDasharray="2 9" strokeLinecap="round" />
      <path d="M10 200 C 70 200, 70 140, 130 140 S 190 80, 240 80" fill="none" stroke="rgb(var(--accent))" strokeWidth="3" strokeLinecap="round" />
      {[[10, 200], [130, 140], [240, 80]].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="7" fill="rgb(var(--surface))" stroke="rgb(var(--accent))" strokeWidth="3" />
      ))}
      <path transform="translate(290 0) scale(1)" d={SPARK} fill="rgb(var(--ember))" />
    </svg>
  );
}

/** Kept for compatibility; the new identity uses no decorative glows. */
export function Glows() {
  return null;
}
