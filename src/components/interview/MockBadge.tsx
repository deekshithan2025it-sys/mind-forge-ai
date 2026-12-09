import { EVALUATION_LABEL } from '../../services/interview';

// Marks every score and piece of feedback that comes from the mock evaluator.
export function MockBadge() {
  return (
    <span className="inline-block rounded-full border border-amber-500/50 bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-200">
      {EVALUATION_LABEL}
    </span>
  );
}
