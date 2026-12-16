// Shows a 0 to 10 score as a bar. A null score means the measure does not apply.
export function ScoreBar({ label, score, max = 10 }: { label: string; score: number | null; max?: number }) {
  if (score === null) {
    return (
      <div className="flex justify-between text-sm">
        <span className="text-fg-muted">{label}</span>
        <span className="text-fg-subtle">Not applicable</span>
      </div>
    );
  }
  const pct = Math.round((score / max) * 100);
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-sm">
        <span className="text-fg-muted">{label}</span>
        <span className="font-mono text-xs font-semibold text-fg">{score}/{max}</span>
      </div>
      <div className="track !h-1.5">
        <div className="track-fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
