import { useState } from 'react';
import { Loader2, Play } from 'lucide-react';
import type { LessonTask, TaskFormat } from '../types';
import { gradeTask } from '../services/grader';
import { llmEnabled } from '../services/llm';
import { runPython } from '../services/pyRunner';
import { fileToCompressedDataUrl } from '../services/image';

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
}

// Task form for all formats. Code is typed (and optionally run), screenshots are uploaded,
// and written steps are typed. The AI marks each task before the marks are saved.
export function TaskPanel({ tasks, format, runnable, savedNotes, savedMarks, savedFeedback, maxMarks, canEdit, onSubmit }: Props) {
  const [draft, setDraft] = useState<string[]>(savedNotes ?? []);
  const [editing, setEditing] = useState(false);
  const [runs, setRuns] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const showResults = savedMarks !== undefined && !editing;
  const valueAt = (i: number) => draft[i] ?? '';
  const setAt = (i: number, value: string) => setDraft((d) => { const next = [...d]; next[i] = value; return next; });

  async function run(i: number) {
    setBusy('Loading the Python runtime (the first run takes a moment)...');
    try {
      const result = await runPython(valueAt(i));
      setRuns((r) => ({ ...r, [i]: result.error ? `${result.output}\n${result.error}`.trim() : result.output }));
    } catch {
      setRuns((r) => ({ ...r, [i]: 'Could not start the Python runtime. Check your internet connection.' }));
    } finally {
      setBusy('');
    }
  }

  async function submit() {
    if (!llmEnabled) return setError('AI marking needs an API key. Add VITE_ANTHROPIC_API_KEY to .env.local.');
    const notes = tasks.map((_, i) => valueAt(i));
    if (notes.every((n) => !n.trim())) return setError('Add evidence to at least one task before submitting.');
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
        <p className="text-sm text-pink-200">Marks secured: {savedMarks} / {maxMarks}</p>
        {tasks.map((task, i) => (
          <div key={task.title} className="space-y-2 rounded-xl border border-white/10 p-4">
            <div className="font-medium text-white">{i + 1}. {task.title}</div>
            {format === 'screenshot' && savedNotes?.[i] ? (
              <img src={savedNotes[i]} alt="Submitted screenshot" className="max-h-64 rounded-lg" />
            ) : format === 'code' ? (
              <pre className="whitespace-pre-wrap rounded-lg bg-black/40 p-3 text-xs text-slate-200">{savedNotes?.[i] || 'No code submitted.'}</pre>
            ) : (
              <p className="whitespace-pre-wrap rounded-lg bg-black/30 p-3 text-xs text-slate-300">{savedNotes?.[i] || 'No submission.'}</p>
            )}
            <p className="text-xs text-emerald-300">{savedFeedback?.[i]}</p>
          </div>
        ))}
        {canEdit ? (
          <button className="btn-ghost" onClick={() => { setDraft(savedNotes ?? []); setEditing(true); }}>Resubmit once</button>
        ) : (
          <p className="text-sm text-slate-400">No resubmissions left for this assessment.</p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {!llmEnabled && (
        <p className="rounded-xl border border-amber-500/40 p-3 text-sm text-amber-200">
          AI marking is off. Add VITE_ANTHROPIC_API_KEY to .env.local to submit tasks for marks.
        </p>
      )}
      {tasks.map((task, i) => (
        <div key={task.title} className="space-y-3 rounded-xl border border-white/10 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-medium text-white">{i + 1}. {task.title}</span>
            <span className="rounded-full bg-purple-500/15 px-2 py-0.5 text-xs text-purple-300">
              {format === 'code' ? 'Write code' : format === 'screenshot' ? 'Upload screenshot' : 'Write steps'}
            </span>
          </div>
          <ul className="list-disc pl-5 text-xs text-slate-400">
            {task.criteria.map((c) => <li key={c}>{c}</li>)}
          </ul>

          {format === 'code' && (
            <>
              <textarea
                className="input min-h-40 font-mono text-sm"
                spellCheck={false}
                placeholder="# Write your Python code here"
                value={valueAt(i)}
                onChange={(e) => setAt(i, e.target.value)}
              />
              {runnable && (
                <div className="space-y-2">
                  <button type="button" className="btn-ghost" disabled={!!busy} onClick={() => run(i)}><Play size={14} />Run code</button>
                  {runs[i] !== undefined && <pre className="whitespace-pre-wrap rounded-lg bg-black/40 p-3 text-xs text-slate-200">{runs[i] || '(no output)'}</pre>}
                </div>
              )}
            </>
          )}

          {format === 'screenshot' && (
            <div className="space-y-2">
              <input
                type="file"
                accept="image/png,image/jpeg"
                className="text-sm text-slate-300"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try {
                    setAt(i, await fileToCompressedDataUrl(file));
                    setError('');
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Could not read the image.');
                  }
                }}
              />
              {valueAt(i) && <img src={valueAt(i)} alt="Your screenshot" className="max-h-64 rounded-lg" />}
            </div>
          )}

          {format === 'text' && (
            <textarea
              className="input min-h-24 text-sm"
              placeholder="Write numbered steps. Name the tool or part you use and the result you expect."
              value={valueAt(i)}
              onChange={(e) => setAt(i, e.target.value)}
            />
          )}
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn" disabled={!!busy || !llmEnabled} onClick={submit}>
          {busy ? <Loader2 size={16} className="animate-spin" /> : null}
          {busy || 'Submit tasks for AI marking'}
        </button>
        {editing && <button className="btn-ghost" onClick={() => setEditing(false)}>Cancel</button>}
        {error && <span className="text-sm text-red-400">{error}</span>}
      </div>
    </div>
  );
}
