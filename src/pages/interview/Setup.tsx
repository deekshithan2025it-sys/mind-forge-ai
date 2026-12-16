import { InterviewCoach } from '../../components/interview/InterviewCoach';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Clock, History, Mic, PlayCircle, ShieldAlert, Sparkles } from 'lucide-react';
import { PageHeader } from '../../components/ui';
import { InterviewerAvatar } from '../../components/interview/InterviewerAvatar';
import { askedQuestionIds, myInterviews, setState, useAppState } from '../../store';
import {
  buildInterview,
  CATEGORY_LABEL,
  categoryText,
  DIFFICULTY_LABEL,
  difficultyText,
  aiMarkingAvailable,
  EVALUATION_LABEL,
  ROLE_LABEL,
  roleText,
} from '../../services/interview';
import { MOCK_CONTENT_NOTE } from '../../services/interview/questionBank';
import {
  DEFAULT_SETUP,
  MAX_QUESTIONS,
  MAX_TEXT_LENGTH,
  resolveSetup,
  roleIsNeeded,
  type SetupErrors,
  type SetupForm,
} from '../../services/interview/setup';
import { SelectField, TextField, type SelectOption } from '../../components/interview/FormFields';
import type { InterviewCategory, InterviewDifficulty, InterviewRole } from '../../types';
import { ApiError } from '../../services/api';
import { createRemoteInterview } from '../../services/sync';

// The form is kept for this browser tab, so moving around the app and back keeps the choices.
const DRAFT_KEY = 'mindforge-interview-setup';

function loadDraft(): SetupForm {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    return raw ? { ...DEFAULT_SETUP, ...(JSON.parse(raw) as Partial<SetupForm>) } : DEFAULT_SETUP;
  } catch {
    return DEFAULT_SETUP;
  }
}

const withOthers = <T extends string>(labels: Record<T, string>): SelectOption<T | 'other'>[] => [
  ...(Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] })),
  { value: 'other', label: 'Others' },
];

const CATEGORY_OPTIONS = withOthers<InterviewCategory>(CATEGORY_LABEL);
const DIFFICULTY_OPTIONS = withOthers<InterviewDifficulty>(DIFFICULTY_LABEL);
const ROLE_OPTIONS = withOthers<InterviewRole>(ROLE_LABEL);
const COUNT_OPTIONS: SelectOption<SetupForm['count']>[] = [
  { value: '5', label: '5 Questions' },
  { value: '10', label: '10 Questions' },
  { value: '15', label: '15 Questions' },
  { value: 'other', label: 'Others' },
];

export function InterviewSetup() {
  const nav = useNavigate();
  const state = useAppState();
  const inProgress = myInterviews(state).find((r) => !r.completedAt);
  const [form, setForm] = useState<SetupForm>(loadDraft);
  const [attempted, setAttempted] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(form));
    } catch {
      // Storage may be full or blocked. The form still works without the draft.
    }
  }, [form]);

  const update = <K extends keyof SetupForm>(key: K, value: SetupForm[K]) => setForm((f) => ({ ...f, [key]: value }));
  const result = resolveSetup(form);
  const errors: SetupErrors = result.ok ? {} : result.errors;
  // Field errors show after the first Start attempt, or while a custom field is being typed in.
  const showError = (key: keyof SetupErrors) => Boolean(errors[key]) && (attempted || form[key] !== '');

  async function start() {
    setAttempted(true);
    const email = state.session;
    if (!email) return setError('Please log in again to start an interview.');
    if (!result.ok) return;
    if (inProgress && !window.confirm('You have an interview in progress. Starting a new one will end it. Continue?')) return;
    const now = new Date().toISOString();
    try {
      // Saved first, so the interview uses the id the server assigns.
      const saved = await createRemoteInterview(buildInterview(result.config, email, askedQuestionIds(state)));
      setState((s) => ({
        ...s,
        // The unfinished interview is kept for the record but can no longer be resumed.
        interviews: [
          saved,
          ...s.interviews.map((r) => (r.ownerEmail === email && !r.completedAt && !r.abandonedAt ? { ...r, abandonedAt: now } : r)),
        ],
      }));
      nav('/interview/session');
    } catch (err) {
      setError(err instanceof ApiError ? `Could not start the interview. ${err.message}` : 'Could not start the interview. Please try again.');
    }
  }

  const roleVisible = roleIsNeeded(form);
  const roleOptional = form.category === 'other';

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Practise before the real thing"
        icon={Mic}
        title={<>AI Mock <span className="text-gradient">Interview</span></>}
        description="Choose the type of interview, the level and the role. You answer one question at a time, then review your answers."
        actions={<Link to="/interview/history" className="btn-secondary"><History size={16} />Interview history</Link>}
      />

      {aiMarkingAvailable() ? (
        <p className="notice-accent">
          {MOCK_CONTENT_NOTE} Your answers are marked by AI, with scores, strengths, missing points and a stronger example answer for each question.
        </p>
      ) : (
        <p className="notice-warning">
          {MOCK_CONTENT_NOTE} The AI is not available right now, so scores are labelled "{EVALUATION_LABEL}".
        </p>
      )}

      {inProgress && (
        <section className="relative flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-2xl border border-accent/40 bg-surface p-5 shadow-glow">
          <div className="flex items-center gap-4">
            <span className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-accent text-on-accent">
              <span className="pulse-ring absolute inset-0 rounded-2xl border-2 border-accent" aria-hidden="true" />
              <PlayCircle size={22} />
            </span>
            <div>
              <div className="font-bold text-fg">You have an interview in progress</div>
              <div className="text-sm text-fg-muted">
                {categoryText(inProgress.config)} · {roleText(inProgress.config) ?? 'No job role'} · started {new Date(inProgress.startedAt).toLocaleString()}
              </div>
            </div>
          </div>
          <Link to="/interview/session" className="btn">Continue interview<ArrowRight size={16} /></Link>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <section className="card space-y-6 !p-6 sm:!p-8">
          <h2 className="section-title flex items-center gap-2"><Sparkles size={20} className="text-accent" />Build your interview</h2>
          <div className="grid items-start gap-x-6 gap-y-5 md:grid-cols-2">
            <div className="space-y-3">
              <SelectField<SetupForm['category']>
                id="interview-type"
                label="Interview type"
                value={form.category}
                options={CATEGORY_OPTIONS}
                onChange={(v) => update('category', v)}
              />
              {form.category === 'other' && (
                <TextField
                  id="interview-type-custom"
                  label="Enter your interview type"
                  value={form.customCategory}
                  onChange={(v) => update('customCategory', v)}
                  placeholder="For example: Sales, Teaching, Customer Support"
                  maxLength={MAX_TEXT_LENGTH}
                  error={showError('customCategory') ? errors.customCategory : undefined}
                />
              )}
            </div>

            <div className="space-y-3">
              {roleVisible ? (
                <>
                  <SelectField<SetupForm['role']>
                    id="job-role"
                    label={roleOptional ? 'Job role (optional)' : 'Job role'}
                    value={form.role}
                    options={ROLE_OPTIONS}
                    onChange={(v) => update('role', v)}
                  />
                  {form.role === 'other' && (
                    <TextField
                      id="job-role-custom"
                      label={roleOptional ? 'Enter the job role (optional)' : 'Enter your job role'}
                      value={form.customRole}
                      onChange={(v) => update('customRole', v)}
                      placeholder="For example: Cloud Engineer, QA Tester"
                      maxLength={MAX_TEXT_LENGTH}
                      error={showError('customRole') ? errors.customRole : undefined}
                    />
                  )}
                </>
              ) : (
                <p className="rounded-2xl border border-dashed border-line p-4 text-sm text-fg-muted md:mt-6">
                  A job role is not needed for a general interview.
                </p>
              )}
            </div>

            <div className="space-y-3">
              <SelectField<SetupForm['difficulty']>
                id="difficulty"
                label="Difficulty level"
                value={form.difficulty}
                options={DIFFICULTY_OPTIONS}
                onChange={(v) => update('difficulty', v)}
              />
              {form.difficulty === 'other' && (
                <TextField
                  id="difficulty-custom"
                  label="Enter the difficulty level"
                  value={form.customDifficulty}
                  onChange={(v) => update('customDifficulty', v)}
                  placeholder="For example: Easy, Medium, Senior"
                  maxLength={MAX_TEXT_LENGTH}
                  error={showError('customDifficulty') ? errors.customDifficulty : undefined}
                />
              )}
            </div>

            <div className="space-y-3">
              <SelectField<SetupForm['count']>
                id="question-count"
                label="Number of questions"
                value={form.count}
                options={COUNT_OPTIONS}
                onChange={(v) => update('count', v)}
              />
              {form.count === 'other' && (
                <TextField
                  id="question-count-custom"
                  type="number"
                  label={`Enter the number of questions (1 to ${MAX_QUESTIONS})`}
                  value={form.customCount}
                  onChange={(v) => update('customCount', v)}
                  min={1}
                  max={MAX_QUESTIONS}
                  placeholder={`1 to ${MAX_QUESTIONS}`}
                  error={showError('customCount') ? errors.customCount : undefined}
                />
              )}
            </div>
          </div>

          {result.ok && result.config.notes && result.config.notes.length > 0 && (
            <div className="notice-warning flex-col !gap-1" role="status">
              <div className="flex items-center gap-2 font-semibold"><AlertTriangle size={16} />Fallback questions will be used</div>
              <ul className="list-disc space-y-1 pl-5">
                {result.config.notes.map((n) => <li key={n}>{n}</li>)}
              </ul>
            </div>
          )}

          {error && <p className="notice-danger" role="alert">{error}</p>}
          {attempted && !result.ok && <p className="notice-danger" role="alert">Please fix the highlighted fields before starting.</p>}
        </section>

        {/* Live preview of the interview */}
        <aside className="relative overflow-hidden rounded-2xl border border-line/70 bg-surface-2 p-6 shadow-card lg:sticky lg:top-6 lg:self-start">
          <div className="relative flex items-end gap-4">
            <InterviewerAvatar className="h-36 w-28 shrink-0" />
            <div className="pb-3">
              <span className="chip-accent"><span className="h-1.5 w-1.5 rounded-full bg-accent" />Ready when you are</span>
              <div className="mt-2 font-display text-xl font-semibold text-fg">Your interview</div>
            </div>
          </div>
          <div className="relative mt-4 space-y-2 border-t border-line/60 pt-4 text-sm">
            {result.ok ? (
              <>
                <div className="flex justify-between gap-3"><span className="text-fg-subtle">Questions</span><span className="font-semibold text-fg">{result.config.count}</span></div>
                <div className="flex justify-between gap-3"><span className="text-fg-subtle">Type</span><span className="truncate text-right font-semibold text-fg">{categoryText(result.config)}</span></div>
                <div className="flex justify-between gap-3"><span className="text-fg-subtle">Level</span><span className="truncate text-right font-semibold text-fg">{difficultyText(result.config)}</span></div>
                <div className="flex justify-between gap-3"><span className="text-fg-subtle">Role</span><span className="truncate text-right font-semibold text-fg">{roleText(result.config) ?? 'No job role'}</span></div>
              </>
            ) : (
              <p className="text-fg-subtle">Complete the fields to see your interview.</p>
            )}
          </div>
          <p className="relative mt-4 flex items-start gap-2 text-xs text-fg-subtle"><Clock size={14} className="mt-0.5 shrink-0" />You get two minutes per question. When time runs out, your answer is saved and the interview moves on.</p>
          <button className="btn-ember relative mt-5 w-full !py-3" onClick={start}><Mic size={16} />Start Interview</button>
        </aside>
      </div>

      <InterviewCoach
        chatKey="interview-coach"
        context={result.ok ? `The learner is setting up a practice interview: ${categoryText(result.config)}, level ${difficultyText(result.config)}${roleText(result.config) ? `, role ${roleText(result.config)}` : ''}, ${result.config.count} questions.` : undefined}
        suggestions={['How do I answer "Tell me about yourself"?', 'Ask me a practice question', 'What do interviewers look for in technical answers?']}
      />
    </div>
  );
}
