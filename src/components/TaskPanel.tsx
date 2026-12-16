import { AskAi } from './AskAi';
import { useEffect, useState } from 'react';
import { FileText, Image as ImageIcon, Loader2, Paperclip, Play, X } from 'lucide-react';
import type { LessonTask, TaskFormat } from '../types';
import { canMark, gradeTask, MARKING_OFF_MESSAGE } from '../services/grader';
import { aiFlagsAllOff, refreshAiFlags } from '../services/llm';
import { runPython } from '../services/pyRunner';
import { ApiError } from '../services/api';
import {
  ACCEPTED_FILES,
  decodeSubmission,
  emptySubmission,
  encodeSubmission,
  hasEvidence,
  MAX_ATTACHMENTS,
  MAX_FILE_MB,
  readAttachment,
  type Attachment,
  type TaskSubmission,
} from '../services/submission';

interface Props {
  tasks: LessonTask[];
  format: TaskFormat;
  runnable: boolean;          // Python tasks can be run in the browser
  savedNotes?: string[];
  savedMarks?: number;
  savedFeedback?: string[];
  maxMarks: number;
  canEdit: boolean;
  onSubmit: (notes: string[], marks: number, feedback: string[]) => void;
  // Where the tasks come from, so the AI can give hints and explain feedback from the right lesson (RAG).
  ai?: { journeyId: string; topic: string; step?: number; lessonTitle?: string };
}

const HINT_SYSTEM = `You are Nova, the AI tutor in MindForge AI. The learner asks for help with a practical task. Give a helpful hint, not the full solution: point to the relevant idea from the lesson sources, suggest a first step or a way to check their work, and mention common mistakes. Do not write the complete answer or complete code. Keep it under 150 words, in Markdown.`;

const FEEDBACK_SYSTEM = `You are Nova, the AI tutor in MindForge AI. The learner's practical task was marked by AI and they ask you to explain the feedback. Explain, criterion by criterion where useful, what the submission did well, what was missing or wrong and why it matters, and give concrete steps to improve it, using the lesson sources. Be fair, specific and encouraging. Keep it under 250 words, in Markdown.`;

function taskText(task: LessonTask): string {
  return `Task: ${task.title}\nCriteria:\n${task.criteria.map((c) => `- ${c}`).join('\n')}`;
}

// Shows the files attached to a task: pictures as thumbnails, documents by name with their text.
function AttachmentList({ items, onRemove }: { items: Attachment[]; onRemove?: (index: number) => void }) {
  if (items.length === 0) return null;
  return (
    <ul className="space-y-2">
      {items.map((a, i) => (
        <li key={`${a.name}-${i}`} className="rounded-lg border border-line p-2 text-xs text-fg-muted">
          <div className="flex items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-1.5">
              {a.kind === 'image' ? <ImageIcon size={14} className="shrink-0" /> : <FileText size={14} className="shrink-0" />}
              <span className="truncate text-fg">{a.name}</span>
              {a.kind === 'document' && (
                <span className="shrink-0 text-fg-subtle">
                  · {a.text ? `${a.text.length.toLocaleString()} characters read` : 'no text'}
                  {a.images?.length ? ` · ${a.images.length} picture${a.images.length > 1 ? 's' : ''}` : ''}
                  {a.truncated ? ' · long file, first part used' : ''}
                </span>
              )}
            </span>
            {onRemove && (
              <button type="button" className="shrink-0 hover:text-danger" aria-label={`Remove ${a.name}`} onClick={() => onRemove(i)}>
                <X size={14} />
              </button>
            )}
          </div>
          {a.kind === 'image' && a.dataUrl && <img src={a.dataUrl} alt={a.name} className="mt-2 max-h-48 rounded" />}
          {a.kind === 'document' && (a.text || a.images?.length) ? (
            <details className="mt-1">
              <summary className="cursor-pointer text-fg-subtle">Show what was read from this file</summary>
              {a.text && <p data-no-translate className="mt-1 max-h-40 overflow-y-auto whitespace-pre-wrap rounded bg-canvas p-2">{a.text.slice(0, 3000)}{a.text.length > 3000 ? '…' : ''}</p>}
              {a.images?.map((url, k) => <img key={k} src={url} alt={`${a.name}, picture ${k + 1}`} className="mt-2 max-h-40 rounded" />)}
            </details>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

// Task form for all formats. Code is typed (and optionally run), written answers are typed, and any
// task can have files attached: screenshots and pictures, PDFs, Word and text documents.
// The AI marks all of the evidence for each task before the marks are saved.
export function TaskPanel({ tasks, format, runnable, savedNotes, savedMarks, savedFeedback, maxMarks, canEdit, onSubmit, ai }: Props) {
  const where = ai ? `Course: "${ai.topic}"${ai.lessonTitle ? `, lesson "${ai.lessonTitle}"` : ' (final assessment)'}.` : '';
  const retrieval = { scopes: ['journey' as const, 'course' as const], journeyId: ai?.journeyId, step: ai?.step, limit: 4 };
  const [draft, setDraft] = useState<TaskSubmission[]>(() => (savedNotes ?? []).map((n) => decodeSubmission(n, format)));
  const [editing, setEditing] = useState(false);
  const [runs, setRuns] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState('');
  const [uploading, setUploading] = useState<Record<number, boolean>>({});
  const [error, setError] = useState('');
  // If no AI was found at sign-in, ask the server again so marking is not left switched off.
  const [, setAiChecked] = useState(false);
  useEffect(() => {
    if (aiFlagsAllOff()) void refreshAiFlags().then(() => setAiChecked(true));
  }, []);
  const showResults = savedMarks !== undefined && !editing;
  const at = (i: number): TaskSubmission => draft[i] ?? emptySubmission();
  const update = (i: number, fn: (s: TaskSubmission) => TaskSubmission) =>
    setDraft((d) => {
      const next = [...d];
      next[i] = fn(next[i] ?? emptySubmission());
      return next;
    });
  const anyUploading = Object.values(uploading).some(Boolean);
  const markable = canMark(format, { text: '', attachments: draft.flatMap((s) => s?.attachments ?? []) });

  async function run(i: number) {
    setBusy('Loading the Python runtime (the first run takes a moment)...');
    try {
      const result = await runPython(at(i).text);
      setRuns((r) => ({ ...r, [i]: result.error ? `${result.output}\n${result.error}`.trim() : result.output }));
    } catch {
      setRuns((r) => ({ ...r, [i]: 'Could not start the Python runtime. Check your internet connection.' }));
    } finally {
      setBusy('');
    }
  }

  async function attach(i: number, files: FileList | null) {
    if (!files || files.length === 0) return;
    const room = MAX_ATTACHMENTS - at(i).attachments.length;
    const chosen = Array.from(files).slice(0, Math.max(0, room));
    if (chosen.length < files.length) setError(`You can attach up to ${MAX_ATTACHMENTS} files to each task.`);
    else setError('');
    setUploading((u) => ({ ...u, [i]: true }));
    for (const file of chosen) {
      try {
        const attachment = await readAttachment(file);
        update(i, (s) => ({ ...s, attachments: [...s.attachments, attachment] }));
      } catch (err) {
        const message =
          err instanceof ApiError && err.status === 404
            ? 'Uploading documents needs the latest server version. Please try again later.'
            : err instanceof Error
              ? err.message
              : `Could not read ${file.name}.`;
        setError(message);
      }
    }
    setUploading((u) => ({ ...u, [i]: false }));
  }

  async function submit() {
    const submissions = tasks.map((_, i) => at(i));
    if (!submissions.some(hasEvidence)) return setError('Add evidence to at least one task before submitting.');
    if (!markable) return setError(MARKING_OFF_MESSAGE);
    const notes = submissions.map(encodeSubmission);
    setError('');
    setBusy('The AI is marking your tasks...');
    try {
      const grades = await Promise.all(tasks.map((t, i) => gradeTask(t, notes[i], format, runnable ? runs[i] : undefined)));
      const total = grades.reduce((sum, g) => sum + g.score, 0);
      const marks = Math.round((total / (10 * tasks.length)) * maxMarks);
      const feedback = grades.map((g, i) => `Score ${g.score}/10. Criteria met: ${g.criteria.filter(Boolean).length} of ${tasks[i].criteria.length}. ${g.feedback}`);
      setEditing(false);
      onSubmit(notes, marks, feedback);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Marking failed. Please try again.');
    } finally {
      setBusy('');
    }
  }

  if (showResults) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-accent">Marks secured: {savedMarks} / {maxMarks}</p>
        {tasks.map((task, i) => {
          const s = decodeSubmission(savedNotes?.[i], format);
          return (
            <div key={task.title} className="space-y-2 rounded-xl border border-line p-4">
              <div className="font-medium text-fg">{i + 1}. {task.title}</div>
              {s.text.trim() &&
                (format === 'code' ? (
                  <pre className="whitespace-pre-wrap rounded-lg bg-canvas p-3 text-xs text-fg">{s.text}</pre>
                ) : (
                  <p data-no-translate className="whitespace-pre-wrap rounded-lg bg-surface-2 p-3 text-xs text-fg-muted">{s.text}</p>
                ))}
              <AttachmentList items={s.attachments} />
              {!hasEvidence(s) && <p className="text-xs text-fg-subtle">No submission.</p>}
              <p className="text-xs text-success">{savedFeedback?.[i]}</p>
              {ai && savedFeedback?.[i] && (
                <AskAi
                  label="Explain my feedback"
                  system={FEEDBACK_SYSTEM}
                  question={() => `${where}\n${taskText(task)}\n\nThe learner's submission:\n${s.text.slice(0, 4000) || '(no written text)'}${s.attachments.length ? `\nAttached files: ${s.attachments.map((a) => a.name).join(', ')}` : ''}\n\nMarks: ${savedMarks} / ${maxMarks} for all tasks.\nFeedback for this task: ${savedFeedback[i]}\n\nExplain this feedback to the learner.`}
                  query={() => `${task.title} ${task.criteria.join(' ')}`}
                  retrieval={retrieval}
                  maxTokens={1400}
                />
              )}
            </div>
          );
        })}
        {canEdit ? (
          <button className="btn-ghost" onClick={() => { setDraft((savedNotes ?? []).map((n) => decodeSubmission(n, format))); setEditing(true); }}>Resubmit once</button>
        ) : (
          <p className="text-sm text-fg-muted">No resubmissions left for this assessment.</p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {!markable && (
        <p className="notice-warning">{MARKING_OFF_MESSAGE}</p>
      )}
      {tasks.map((task, i) => {
        const s = at(i);
        return (
          <div key={task.title} className="space-y-3 rounded-xl border border-line bg-surface-2/40 p-5 transition focus-within:border-accent/50">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-fg">{i + 1}. {task.title}</span>
              <span className="chip-accent">
                {format === 'code' ? 'Write code' : format === 'screenshot' ? 'Upload screenshots or files' : 'Write steps or upload files'}
              </span>
            </div>
            <ul className="list-disc pl-5 text-xs text-fg-muted">
              {task.criteria.map((c) => <li key={c}>{c}</li>)}
            </ul>
            {ai && (
              <AskAi
                label="Get a hint"
                system={HINT_SYSTEM}
                question={() => `${where}\n${taskText(task)}${s.text.trim() ? `\n\nWhat the learner has written so far:\n${s.text.slice(0, 3000)}` : ''}\n\nGive the learner a hint for this task.`}
                query={() => `${task.title} ${task.criteria.join(' ')}`}
                retrieval={retrieval}
              />
            )}

            {format === 'code' && (
              <>
                <textarea
                  className="input min-h-40 font-mono text-sm"
                  spellCheck={false}
                  placeholder="# Write your Python code here"
                  value={s.text}
                  onChange={(e) => update(i, (x) => ({ ...x, text: e.target.value }))}
                />
                {runnable && (
                  <div className="space-y-2">
                    <button type="button" className="btn-ghost" disabled={!!busy} onClick={() => run(i)}><Play size={14} />Run code</button>
                    {runs[i] !== undefined && <pre className="whitespace-pre-wrap rounded-lg bg-canvas p-3 text-xs text-fg">{runs[i] || '(no output)'}</pre>}
                  </div>
                )}
              </>
            )}

            {format !== 'code' && (
              <textarea
                className="input min-h-24 text-sm"
                placeholder={
                  format === 'screenshot'
                    ? 'Optional: describe what your screenshots or files show.'
                    : 'Write numbered steps, or attach a document. Name the tool or part you use and the result you expect.'
                }
                value={s.text}
                onChange={(e) => update(i, (x) => ({ ...x, text: e.target.value }))}
              />
            )}

            <AttachmentList items={s.attachments} onRemove={(k) => update(i, (x) => ({ ...x, attachments: x.attachments.filter((_, j) => j !== k) }))} />

            <label className={`btn-ghost w-fit cursor-pointer ${uploading[i] || s.attachments.length >= MAX_ATTACHMENTS ? 'pointer-events-none opacity-50' : ''}`}>
              {uploading[i] ? <Loader2 size={14} className="animate-spin" /> : <Paperclip size={14} />}
              {uploading[i] ? 'Reading files...' : format === 'screenshot' ? 'Upload screenshots or files' : 'Attach files'}
              <input
                type="file"
                multiple
                accept={ACCEPTED_FILES}
                className="sr-only"
                disabled={uploading[i] || s.attachments.length >= MAX_ATTACHMENTS}
                onChange={(e) => {
                  void attach(i, e.target.files);
                  e.target.value = '';
                }}
              />
            </label>
            <p className="text-xs text-fg-subtle">
              Screenshots (PNG, JPG), PDF, Word (.docx) or text files, up to {MAX_FILE_MB} MB each and {MAX_ATTACHMENTS} per task.
            </p>
          </div>
        );
      })}
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn" disabled={!!busy || anyUploading || !markable} onClick={submit}>
          {busy ? <Loader2 size={16} className="animate-spin" /> : null}
          {busy || 'Submit tasks for AI marking'}
        </button>
        {editing && <button className="btn-ghost" onClick={() => setEditing(false)}>Cancel</button>}
        {error && <span className="text-sm font-medium text-danger" role="alert">{error}</span>}
      </div>
    </div>
  );
}
