import { evaluationLabel } from '../../services/interview';

// Shows how the scores and feedback were produced: by the AI, or by the mock scorer.
export function EvaluationBadge({ evaluator }: { evaluator: 'mock' | 'ai' }) {
  const ai = evaluator === 'ai';
  return (
    <span
      className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${
        ai ? 'border-accent/50 bg-accent/10 text-accent' : 'border-warning/50 bg-warning/10 text-warning'
      }`}
    >
      {evaluationLabel(evaluator)}
    </span>
  );
}
