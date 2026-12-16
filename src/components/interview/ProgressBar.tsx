export function ProgressBar({ value, max, label }: { value: number; max: number; label?: string }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="space-y-2">
      {label && (
        <div className="flex justify-between text-xs text-fg-subtle">
          <span className="font-semibold">{label}</span>
          <span className="font-semibold text-fg">{value} of {max}</span>
        </div>
      )}
      <div className="track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <div className="track-fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
