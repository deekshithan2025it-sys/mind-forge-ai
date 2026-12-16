import { Link } from 'react-router-dom';
import { ArrowUpRight, History, Mic } from 'lucide-react';
import { myInterviews, useAppState } from '../../store';
import { categoryText, difficultyText, evaluationLabel, roleText } from '../../services/interview';
import { EmptyState, PageHeader, Ring } from '../../components/ui';

export function InterviewHistory() {
  const state = useAppState();
  const completed = myInterviews(state).filter((r) => r.completedAt && r.overall !== undefined);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Interview room"
        icon={History}
        title="Interview history"
        description="Your completed mock interviews, newest first. Each score shows whether it was marked by AI."
        actions={<Link to="/interview" className="btn"><Mic size={16} />Start new interview</Link>}
      />

      {completed.length === 0 ? (
        <EmptyState icon={Mic} title="No interviews yet" text="You have not completed a mock interview yet." action={<Link className="btn" to="/interview">Set up an interview</Link>} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {completed.map((r, i) => (
            <Link key={r.id} to={`/interview/report/${r.id}`} className="rise card card-interactive group flex items-center gap-5 !p-5" style={{ animationDelay: `${Math.min(i, 8) * 50}ms` }}>
              <Ring pct={(r.overall ?? 0) * 10} size={76} stroke={7}>
                <span className="font-display text-xl font-semibold text-fg">{r.overall}</span>
                <span className="text-[9px] font-bold text-fg-subtle">/10</span>
              </Ring>
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="truncate font-display text-lg font-semibold text-fg">{roleText(r.config) ?? categoryText(r.config)}</div>
                  <ArrowUpRight size={18} className="shrink-0 text-fg-subtle transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent" />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <span className="chip-accent !py-0.5">{categoryText(r.config)}</span>
                  <span className="chip !py-0.5">{difficultyText(r.config)}</span>
                </div>
                <div className="flex justify-between text-xs text-fg-subtle">
                  <span>{new Date(r.completedAt ?? r.startedAt).toLocaleDateString()}</span>
                  <span>{r.config.count} questions · {evaluationLabel(r.evaluator)}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
