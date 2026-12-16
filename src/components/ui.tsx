import { useId, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, type LucideIcon } from 'lucide-react';

/** Page heading used on every screen: eyebrow, title, description and actions. */
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  icon: Icon,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  icon?: LucideIcon;
}) {
  return (
    <header className="rise flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
      <div className="min-w-0 max-w-3xl space-y-1.5">
        {eyebrow && (
          <p className="eyebrow">
            {Icon && <Icon size={14} strokeWidth={2.25} />}
            {eyebrow}
          </p>
        )}
        <h1 className="page-title">{title}</h1>
        {description && <p className="max-w-2xl text-[0.94rem] leading-relaxed text-fg-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function SectionTitle({ title, to, label, icon: Icon, hint }: { title: string; to?: string; label?: string; icon?: LucideIcon; hint?: string }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="section-title flex items-center gap-2.5">
          {Icon && (
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent/10 text-accent">
              <Icon size={15} />
            </span>
          )}
          {title}
        </h2>
        {hint && <p className="mt-1 text-sm text-fg-subtle">{hint}</p>}
      </div>
      {to && label && (
        <Link to={to} className="group inline-flex items-center gap-1.5 text-sm font-semibold text-accent">
          {label}
          <ArrowRight size={14} className="transition group-hover:translate-x-0.5" />
        </Link>
      )}
    </div>
  );
}

/** A friendly empty state with an icon, used instead of plain "nothing here" text. */
export function EmptyState({ icon: Icon, title, text, action }: { icon: LucideIcon; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-dashed border-line bg-surface px-6 py-10 text-center">
      <div className="relative mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-accent/10 text-accent">
        <Icon size={24} />
      </div>
      <p className="relative mt-4 font-display font-semibold text-fg">{title}</p>
      {text && <p className="relative mx-auto mt-1 max-w-sm text-sm text-fg-muted">{text}</p>}
      {action && <div className="relative mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

/** Horizontal progress bar in the accent colour. */
export function Bar({ value, max, className = '' }: { value: number; max: number; className?: string }) {
  const pct = max === 0 ? 0 : Math.min(100, Math.round((value / max) * 100));
  return (
    <div className={`track ${className}`} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
      <div className="track-fill" style={{ width: `${pct}%` }} />
    </div>
  );
}

/** Circular progress indicator. */
export function Ring({ pct, size = 120, stroke = 10, children }: { pct: number; size?: number; stroke?: number; children?: ReactNode }) {
  const id = `ring-${useId().replace(/:/g, '')}`;
  const r = (size - stroke) / 2;
  const len = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, pct));
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-surface-2" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          stroke="rgb(var(--accent))" data-ring={id}
          strokeDasharray={len}
          strokeDashoffset={len * (1 - clamped / 100)}
          className="transition-[stroke-dashoffset] duration-1000 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}

/** Small statistic tile. */
export function Stat({ icon: Icon, label, value, tone = 'accent' }: { icon: LucideIcon; label: string; value: ReactNode; tone?: 'accent' | 'ember' | 'sky' }) {
  const toneClass = { accent: 'bg-accent/10 text-accent', ember: 'bg-ember/10 text-ember', sky: 'bg-accent/10 text-accent' }[tone];
  return (
    <div className="group flex items-center gap-3 rounded-xl border border-line bg-surface p-3.5 transition hover:shadow-lift">
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${toneClass}`}>
        <Icon size={18} />
      </span>
      <div className="min-w-0">
        <div className="font-display text-xl font-bold leading-none text-fg">{value}</div>
        <div className="mt-1 truncate text-xs text-fg-subtle">{label}</div>
      </div>
    </div>
  );
}

/** Back link shown at the top of nested pages. */
export function BackLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="group inline-flex items-center gap-2 text-sm font-medium text-fg-muted transition hover:text-fg">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface transition group-hover:-translate-x-0.5">
        <ArrowRight size={14} className="rotate-180" />
      </span>
      {children}
    </Link>
  );
}
