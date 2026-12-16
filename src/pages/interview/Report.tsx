import { InterviewCoach } from '../../components/interview/InterviewCoach';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BookOpen, ChevronDown, FileBarChart, History, Lightbulb, RefreshCw, ShieldAlert, Sparkles, ThumbsUp, TrendingDown, TrendingUp } from 'lucide-react';
import { askedQuestionIds, myInterviews, setState, useAppState } from '../../store';
import { buildInterview, categoryText, difficultyText, evaluationLabel, IRRELEVANT_MESSAGE, roleText, summarise } from '../../services/interview';
import { AnswerReview } from '../../components/interview/AnswerReview';
import { EvaluationBadge } from '../../components/interview/MockBadge';
import { ScoreBar } from '../../components/interview/ScoreBar';
import { EmptyState, Ring } from '../../components/ui';
import { Glows } from '../../components/Art';
import { ApiError } from '../../services/api';
import { createRemoteInterview, reportSyncError } from '../../services/sync';

function List({ title, items, empty, icon: Icon, tone }: { title: string; items: string[]; empty: string; icon: typeof ThumbsUp; tone: string }) {
  return (
    <div className="card space-y-3 !p-5">
      <h2 className="flex items-center gap-2 font-bold text-fg">
        <span className={`flex h-8 w-8 items-center justify-center rounded-xl ${tone}`}><Icon size={16} /></span>
        {title}
      </h2>
      {items.length === 0 ? (
        <p className="text-sm text-fg-subtle">{empty || 'Nothing to show.'}</p>
      ) : (
        <ul className="space-y-2 text-sm text-fg-muted">
          {items.map((item) => <li key={item} className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-60" />{item}</li>)}
        </ul>
      )}
    </div>
  );
}

export function InterviewReport() {
  const { id } = useParams();
  const nav = useNavigate();
  const state = useAppState();
  const record = myInterviews(state).find((r) => r.id === id);

  if (!record || !record.completedAt || record.overall === undefined) {
    return (
      <EmptyState
        icon={FileBarChart}
        title="This report is not available"
        text="It may still be in progress."
        action={
          <div className="flex flex-wrap justify-center gap-3">
            <Link className="btn" to="/interview">Back to interview</Link>
            <Link className="btn-secondary" to="/interview/history">Interview history</Link>
          </div>
        }
      />
    );
  }

  const s = summarise(record);
  // Question numbers of answers that did not address the question.
  const irrelevant = record.answers.flatMap((a, i) => (a.evaluation?.irrelevant ? [i + 1] : []));
  const { config } = record;

  async function retake() {
    if (!state.session) return;
    try {
      const saved = await createRemoteInterview(buildInterview(config, state.session, askedQuestionIds(state)));
      setState((st) => ({ ...st, interviews: [saved, ...st.interviews] }));
      nav('/interview/session');
    } catch (err) {
      reportSyncError(err instanceof ApiError ? `Could not start a new interview. ${err.message}` : 'Could not start a new interview. Please try again.');
    }
  }

  return (
    <div className="space-y-8">
      {/* Score hero */}
      <section className="rise relative overflow-hidden rounded-2xl border border-line/70 bg-surface/70 p-6 shadow-card sm:p-8">
        <Glows />
        <div className="relative grid gap-8 lg:grid-cols-[auto_1fr] lg:items-center">
          <div className="flex flex-col items-center gap-3">
            <Ring pct={record.overall * 10} size={176} stroke={14}>
              <span className="font-display text-3xl font-semibold text-fg">{record.overall}</span>
              <span className="text-xs font-bold uppercase tracking-widest text-fg-subtle">out of 10</span>
            </Ring>
            <EvaluationBadge evaluator={record.evaluator} />
          </div>
          <div className="space-y-4">
            <p className="eyebrow"><FileBarChart size={13} />{new Date(record.completedAt).toLocaleString()}</p>
            <h1 className="display text-4xl leading-tight sm:text-[1.75rem]">Interview performance report</h1>
            <div className="flex flex-wrap gap-2">
              <span className="chip-accent">{categoryText(config)}</span>
              <span className="chip">{difficultyText(config)} level</span>
              <span className="chip">{roleText(config) ?? 'No job role'}</span>
              <span className="chip">{config.count} questions</span>
              <span className="chip">{s.answered} of {record.questions.length} answered</span>
            </div>
            <div className="flex flex-wrap gap-3 pt-2">
              <button className="btn" onClick={retake}><RefreshCw size={16} />Retake Interview</button>
              <Link className="btn-secondary" to="/interview/history"><History size={16} />Interview history</Link>
            </div>
          </div>
        </div>
      </section>

      {config.notes && config.notes.length > 0 && (
        <div className="notice-warning flex-col !gap-1" role="status">
          <div className="font-semibold">Fallback questions were used in this interview</div>
          <ul className="list-disc space-y-1 pl-5">
            {config.notes.map((n) => <li key={n}>{n}</li>)}
          </ul>
        </div>
      )}

      <p className={record.evaluator === 'ai' ? 'notice-accent' : 'notice-warning'}>
        <ShieldAlert size={16} className="mt-0.5 shrink-0" />
        <span>
          {record.evaluator === 'ai'
            ? 'Your answers were marked by AI for relevance, accuracy, completeness and clarity. Use the feedback as practice guidance.'
            : 'The AI was not available, so these scores come from a simple length-based scorer and do not judge the meaning of your answers.'}
        </span>
      </p>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <section className="card space-y-4 !p-6">
          <h2 className="section-title">Score by question</h2>
          <p className="text-xs text-fg-subtle">{evaluationLabel(record.evaluator)}</p>
          {irrelevant.length > 0 && (
            <p className="text-xs font-medium text-danger">
              {IRRELEVANT_MESSAGE.replace('Your answer is', irrelevant.length === 1 ? '1 answer was' : `${irrelevant.length} answers were`)} (Q{irrelevant.join(', Q')})
            </p>
          )}
          <div className="space-y-3">
            {record.answers.map((a, i) => (
              <ScoreBar key={a.questionId} label={`Q${i + 1}${a.evaluation?.irrelevant ? ' · irrelevant' : ''}`} score={a.evaluation?.overall ?? 0} />
            ))}
          </div>
        </section>

        <div className="grid gap-4 sm:grid-cols-2">
          <List title="Strengths" icon={TrendingUp} tone="bg-success/10 text-success" items={s.strengths} empty="No strengths were identified." />
          <List title="Areas requiring improvement" icon={TrendingDown} tone="bg-warning/10 text-warning" items={s.improvements} empty="No specific areas were identified." />
          <div className="card space-y-3 !p-5 sm:col-span-2">
            <h2 className="flex items-center gap-2 font-bold text-fg">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-danger/10 text-danger"><TrendingDown size={16} /></span>
              Weakest questions
            </h2>
            {s.weakest.map((w) => (
              <p key={w.number} className="flex gap-3 text-sm text-fg-muted">
                <span className="shrink-0 font-mono text-xs font-semibold text-danger">Q{w.number} · {w.overall}/10</span>{w.text}
              </p>
            ))}
          </div>
          <List title="Recommended topics to study" icon={BookOpen} tone="bg-accent/10 text-accent" items={s.topics} empty="" />
          <List title="Suggested next learning activities" icon={Lightbulb} tone="bg-accent/10 text-accent" items={s.nextSteps} empty="" />
        </div>
      </div>

      <section className="space-y-4">
        <h2 className="section-title flex items-center gap-2"><Sparkles size={20} className="text-accent" />Question details</h2>
        {record.questions.map((q, i) => (
          <details key={q.id} className="card group !p-0">
            <summary className="flex cursor-pointer list-none items-center gap-4 p-5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-2 font-display text-sm font-semibold text-fg">{i + 1}</span>
              <span className="min-w-0 flex-1 text-sm font-medium text-fg-muted group-open:text-fg">{q.text}</span>
              {record.answers[i].evaluation && <span className="chip-accent shrink-0">{record.answers[i].evaluation?.overall}/10</span>}
              <ChevronDown size={18} className="shrink-0 text-fg-subtle transition group-open:rotate-180" />
            </summary>
            <div className="mt-4">
              <AnswerReview number={i + 1} question={q} answer={record.answers[i]} evaluator={record.evaluator} />
            </div>
          </details>
        ))}
      </section>

      <InterviewCoach
        chatKey={`interview-coach-${record.id}`}
        context={`The learner is reviewing a finished practice interview (${categoryText(record.config)}, level ${difficultyText(record.config)}${roleText(record.config) ? `, role ${roleText(record.config)}` : ''}).
${record.questions
  .map((q, i) => {
    const a = record.answers[i];
    const e = a?.evaluation;
    return `Q${i + 1}: ${q.text}\nTheir answer: ${(a?.text ?? '').trim().slice(0, 600) || '(no answer)'}${e ? `\nOverall ${e.overall}/10${e.irrelevant ? ' (irrelevant)' : ''}; missing: ${e.missingConcepts.join('; ') || 'none'}` : ''}`;
  })
  .join('\n\n')
  .slice(0, 12000)}`}
        suggestions={['Which answer should I improve first, and how?', 'Practise my weakest question with me', 'What should I study before my next interview?']}
      />
    </div>
  );
}
