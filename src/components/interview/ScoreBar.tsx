// Shows a 0 to 10 score as a bar. A null score means the measure does not apply.
export function ScoreBar({ label, score, max = 10 }: { label: string; score: number | null; max?: number }) {
  if (score === null) {
    return (
      <div className="flex justify-between text-sm">
        <span className="text-slate-400">{label}</span>
        <span className="text-slate-500">Not applicable</span>
      </div>
    );
  }
  const pct = Math.round((score / max) * 100);
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-sm">
        <span className="text-slate-300">{label}</span>
        <span className="font-semibold text-white">{score}/{max}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
        <div className="h-full bg-gradient-to-r from-purple-500 to-pink-500 transition-all duration-500" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
