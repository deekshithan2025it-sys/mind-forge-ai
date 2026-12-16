import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, History, Mic } from 'lucide-react';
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
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm text-accent">Practise before the real thing</p>
          <h1 className="text-3xl font-bold tracking-tight text-fg">AI Mock Interview</h1>
          <p className="mt-1 text-fg-muted">Choose the type of interview, the level and the role. You answer one question at a time, then review your answers.</p>
        </div>
        <Link to="/interview/history" className="btn-ghost"><History size={16} />Interview history</Link>
      </header>

      {aiMarkingAvailable() ? (
        <p className="rounded-xl border border-accent/40 p-3 text-sm text-fg-muted">
          {MOCK_CONTENT_NOTE} Your answers are marked by AI, with scores, strengths, missing points and a stronger example answer for each question.
        </p>
      ) : (
        <p className="rounded-xl border border-warning/40 p-3 text-sm text-warning">
          {MOCK_CONTENT_NOTE} The AI is not available right now, so scores are labelled "{EVALUATION_LABEL}".
        </p>
      )}

      {inProgress && (
        <section className="card flex flex-wrap items-center justify-between gap-4 border-accent/40">
          <div>
            <div className="font-semibold text-fg">You have an interview in progress</div>
            <div className="text-sm text-fg-muted">
              {categoryText(inProgress.config)} · {roleText(inProgress.config) ?? 'No job role'} · started {new Date(inProgress.startedAt).toLocaleString()}
            </div>
          </div>
          <Link to="/interview/session" className="btn">Continue interview</Link>
        </section>
      )}

      <section className="card max-w-4xl space-y-6">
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
              <p className="rounded-xl border border-line p-3 text-sm text-fg-muted">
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

        {result.ok && (
          <div className="space-y-3 rounded-xl border border-line p-4">
            <div className="text-sm text-fg-muted">
              <span className="font-medium text-fg">Your interview:</span> {result.config.count} questions · {categoryText(result.config)} · {difficultyText(result.config)} level · {roleText(result.config) ?? 'No job role'}
            </div>
            {result.config.notes && result.config.notes.length > 0 && (
              <div className="space-y-1 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm text-warning" role="status">
                <div className="flex items-center gap-2 font-medium"><AlertTriangle size={16} />Fallback questions will be used</div>
                <ul className="list-disc space-y-1 pl-5">
                  {result.config.notes.map((n) => <li key={n}>{n}</li>)}
                </ul>
              </div>
            )}
          </div>
        )}

        <p className="text-xs text-fg-subtle">You get two minutes per question. When time runs out, your answer is saved and the interview moves on.</p>

        {error && <p className="text-sm text-danger" role="alert">{error}</p>}
        {attempted && !result.ok && <p className="text-sm text-danger" role="alert">Please fix the highlighted fields before starting.</p>}
        <button className="btn" onClick={start}><Mic size={16} />Start Interview</button>
      </section>
    </div>
  );
}
