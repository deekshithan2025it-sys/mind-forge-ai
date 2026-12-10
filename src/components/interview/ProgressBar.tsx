export function ProgressBar({ value, max, label }: { value: number; max: number; label?: string }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="space-y-2">
      {label && (
        <div className="flex justify-between text-xs text-fg-muted">
          <span>{label}</span>
          <span>{value} of {max}</span>
        </div>
      )}
      <div className="h-2 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <div className="h-full bg-gradient-to-r from-accent to-accent-strong transition-all duration-500" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
