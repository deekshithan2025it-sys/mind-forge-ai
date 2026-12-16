import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Award, Bookmark, CheckCircle2, ChevronLeft, ChevronRight, Circle, ClipboardCheck, FileText, PlayCircle, Printer, Save, Send, Square, Volume2, VolumeX, Wrench, type LucideIcon } from 'lucide-react';
import { myJourney, setState, updateJourney, updateStep, useAppState } from '../store';
import { reenroll } from '../services/reenroll';
import { createRemoteJourney, reportSyncError } from '../services/sync';
import { generateSummary } from '../services/simulatedAI';
import { replyTo, updateLearnerNotes } from '../services/tutor';
import { marksOf } from '../services/marks';
import { canResubmit, finalTaken, journeyBadge, journeyCertificateEligible, journeyMarks, journeyProgress } from '../services/completion';
import { lessonSpeechText, speak, stopSpeaking } from '../services/speech';
import { Diagram } from '../components/Diagram';
import { TaskPanel } from '../components/TaskPanel';
import { Markdown } from '../components/Markdown';
import { CopyButton } from '../components/CopyButton';
import type { AssessStatus, ChatMessage, StepStatus } from '../types';

const LABEL: Record<StepStatus, string> = { pending: 'Pending', in_progress: 'In Progress', completed: 'Completed' };
const STYLE: Record<StepStatus, string> = {
  pending: 'text-warning bg-warning/10',
  in_progress: 'text-accent bg-accent/10',
  completed: 'text-success bg-success/10',
};
const ICON: Record<StepStatus, LucideIcon> = { pending: Circle, in_progress: PlayCircle, completed: CheckCircle2 };
const ASSESS: Record<AssessStatus, string> = { not_attempted: 'Not attempted', in_progress: 'In progress', completed: 'Completed', skipped: 'Skipped' };

export function JourneyRoadmap() {
  const { id } = useParams();
  const nav = useNavigate();
  const journey = myJourney(useAppState(), id);
  if (!journey) {
    return <p className="text-fg-muted">Journey not found. <Link className="text-accent" to="/">Back to dashboard</Link></p>;
  }
  const done = journey.steps.filter((s) => s.status === 'completed').length;
  const pct = Math.round((done / journey.steps.length) * 100);

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm text-accent">{journey.difficulty} · Learning Journey</p>
        <span className="mb-1 inline-block rounded-full bg-surface-2 px-3 py-1 text-xs text-fg-muted">{journeyBadge(journey)} · Attempt {journey.attempt ?? 1}</span>
        <h1 className="text-3xl font-bold tracking-tight text-fg">{journey.topic}</h1>
        {journey.description && <p className="mt-1 text-fg-muted">{journey.description}</p>}
      </header>

      <section className="card">
        <div className="flex justify-between text-sm">
          <span>{done} of {journey.steps.length} lessons completed</span>
          <span className="font-semibold text-fg">{pct}%</span>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-2">
          <div className="h-full bg-gradient-to-r from-accent to-accent-strong transition-all" style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-3 flex flex-wrap justify-between gap-2 text-sm text-fg-muted">
          <span>Total marks: <span className="font-semibold text-fg">{journeyMarks(journey).total} / {journeyMarks(journey).max}</span> ({journeyMarks(journey).pct}%)</span>
          <span>Completion: <span className="font-semibold text-fg">{journeyProgress(journey).pct}%</span></span>
        </div>
        <p className="mt-2 text-xs text-fg-subtle">A certificate is issued when every lesson is completed and total marks exceed 50%.</p>
      </section>

      {journey.closed && (
        <section className="card space-y-3 border-danger/40">
          <div className="font-semibold text-fg">This attempt is closed</div>
          <p className="text-sm text-fg-muted">Your total marks did not reach the 50% needed for a certificate. Re-enroll to start a fresh attempt. This attempt stays in your history.</p>
          <button
            className="btn"
            onClick={() => {
              if (!window.confirm('Start a new attempt at this course?')) return;
              const fresh = reenroll(journey);
              createRemoteJourney(fresh)
                .then((saved) => {
                  setState((s) => ({ ...s, journeys: [saved, ...s.journeys] }));
                  nav(`/journeys/${saved.id}`);
                })
                .catch(() => reportSyncError('Could not start a new attempt. Check your connection and try again.'));
            }}
          >
            Re-enroll
          </button>
        </section>
      )}

      <ol className="space-y-3">
        {journey.steps.map((s) => {
          const Icon = ICON[s.status];
          const m = marksOf(s);
          return (
            <li key={s.id}>
              <Link to={`/journeys/${journey.id}/steps/${s.number}`} className="card flex items-center gap-4 !p-4 transition hover:border-accent/50">
                <Icon size={20} className="text-accent" />
                <div className="min-w-0 flex-1">
                  <div className="text-xs text-fg-subtle">Lesson {s.number}{s.bookmarked ? ' · Bookmarked' : ''}</div>
                  <div className="truncate font-medium text-fg">{s.title}</div>
                </div>
                <div className="hidden text-right text-xs text-fg-muted sm:block">Marks {m.total}/{m.max}</div>
                <span className={`rounded-full px-3 py-1 text-xs ${STYLE[s.status]}`}>{LABEL[s.status]}</span>
              </Link>
            </li>
          );
        })}
      </ol>

      {journeyCertificateEligible(journey) && (
        <Link to={`/certificates/${journey.id}`} className="card flex items-center gap-4 !p-4 transition hover:border-accent/50">
          <Award size={20} className="text-accent" />
          <div className="flex-1 font-medium text-fg">Certificate ready for this journey</div>
        </Link>
      )}
      <Link to={`/journeys/${journey.id}/final`} className="card flex items-center gap-4 !p-4 transition hover:border-accent/50">
        <Award size={20} className="text-accent" />
        <div className="flex-1">
          <div className="font-medium text-fg">Final comprehensive assessment</div>
          <div className="text-xs text-fg-muted">
            {done === journey.steps.length ? 'Ready to take: 50 marks (20 MCQ and 30 tasks)' : `Available once every lesson is completed (${done}/${journey.steps.length})`}
          </div>
        </div>
      </Link>
    </div>
  );
}

export function StepWorkspace() {
  const { id, n } = useParams();
  const journey = myJourney(useAppState(), id);
  const idx = Number(n) - 1;
  const step = journey?.steps[idx];
  const [question, setQuestion] = useState('');
  const [thinking, setThinking] = useState(false);
  // Nova's answer while it is still being written; null when no answer is in progress.
  const [streaming, setStreaming] = useState<string | null>(null);
  const stopRef = useRef<AbortController | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const [notesDraft, setNotesDraft] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const { preferences } = useAppState();

  // Stop read-aloud, and any answer being written, when leaving the page.
  useEffect(() => () => {
    stopSpeaking();
    stopRef.current?.abort();
  }, []);

  // Keep the newest part of the conversation in view while Nova writes.
  const chatLength = step?.chat.length ?? 0;
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ block: 'nearest' });
  }, [chatLength, streaming]);

  // Opening a lesson starts it. No lesson is locked.
  useEffect(() => {
    if (journey && step && step.status === 'pending') {
      updateStep(journey.id, idx, (st) => ({ ...st, status: 'in_progress' }));
    }
  }, [journey, step, idx]);

  if (!journey || !step) return <p className="text-fg-muted">Lesson not found.</p>;
  const lessonForSpeech = step.lesson;

  function toggleReadAloud() {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    setSpeaking(speak(lessonSpeechText(lessonForSpeech), () => setSpeaking(false), preferences.readAloudAccent));
  }
  const j = journey;
  const total = j.steps.length;
  const marks = marksOf(step);
  const notes = notesDraft ?? step.notes ?? '';

  function ask(e: FormEvent) {
    e.preventDefault();
    void send();
  }

  // Enter sends; Shift+Enter starts a new line, as in other AI chats.
  function onQuestionKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void send();
    }
  }

  async function send() {
    const text = question.trim();
    if (!text || thinking) return;
    const current = step!;
    const history = current.chat;
    updateStep(j.id, idx, (st) => ({ ...st, chat: [...st.chat, { role: 'user', text }] }));
    setQuestion('');
    setThinking(true);
    setStreaming('');
    const controller = new AbortController();
    stopRef.current = controller;
    try {
      const reply = await replyTo(text, current, j.topic, history, { steps: j.steps, index: idx }, {
        onText: (soFar) => setStreaming(soFar),
        signal: controller.signal,
      });
      if (!reply.text.trim()) return; // Stopped before anything was written.
      // The server stores up to 20000 characters per message.
      const answer: ChatMessage = { role: 'ai', text: reply.text.slice(0, 20000), diagram: reply.diagram, ...(reply.memory ? { memory: reply.memory } : {}) };
      updateStep(j.id, idx, (st) => ({ ...st, chat: [...st.chat, answer] }));
      // In the background, Nova updates its notes on what this student understands and finds hard.
      const at = history.length + 1;
      updateLearnerNotes(j.topic, current, [...history, { role: 'user', text }, answer])
        .then((memory) => {
          if (!memory) return;
          updateStep(j.id, idx, (st) => ({
            ...st,
            chat: st.chat.map((m, i) => (i === at && m.role === 'ai' && m.text === answer.text ? { ...m, memory } : m)),
          }));
        })
        .catch(() => undefined);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'unknown error';
      updateStep(j.id, idx, (st) => ({
        ...st,
        chat: [...st.chat, { role: 'ai', text: `Sorry, Nova could not be reached (${message}). Please try again in a moment.` }],
      }));
    } finally {
      stopRef.current = null;
      setStreaming(null);
      setThinking(false);
    }
  }

  const mcqText = step.mcqStatus === 'completed' ? `Completed · ${step.mcqScore}/${step.mcq.length}` : ASSESS[step.mcqStatus];
  const taskText = step.taskScore !== undefined ? `Submitted · ${step.taskScore}/10` : 'Not submitted';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link to={`/journeys/${j.id}`} className="btn-ghost"><ChevronLeft size={16} />Roadmap</Link>
        <div className="flex gap-2">
          {idx > 0 && <Link to={`/journeys/${j.id}/steps/${idx}`} className="btn-ghost">Previous</Link>}
          {idx < total - 1 ? (
            <Link to={`/journeys/${j.id}/steps/${idx + 2}`} className="btn-ghost">Next lesson <ChevronRight size={16} /></Link>
          ) : (
            <Link to={`/journeys/${j.id}/final`} className="btn-ghost">Final assessment <ChevronRight size={16} /></Link>
          )}
        </div>
      </div>

      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-accent">Lesson {step.number} of {total} · {LABEL[step.status]} · Marks {marks.total}/{marks.max}</p>
          <h1 className="text-3xl font-bold tracking-tight text-fg">{step.title}</h1>
          <p className="mt-2 text-fg-muted">{step.objective}</p>
        </div>
        <button className="btn-ghost shrink-0" onClick={() => updateStep(j.id, idx, (st) => ({ ...st, bookmarked: !st.bookmarked }))}>
          <Bookmark size={16} className={step.bookmarked ? 'fill-accent text-accent' : ''} />
          {step.bookmarked ? 'Bookmarked' : 'Bookmark'}
        </button>
      </header>

      <section className="card space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-semibold text-fg"><Wrench size={18} className="text-accent" />Lesson</h2>
          {preferences.readAloud && (
            <button type="button" className="btn-ghost" onClick={toggleReadAloud}>
              {speaking ? <VolumeX size={16} /> : <Volume2 size={16} />}{speaking ? 'Stop' : 'Read aloud'}
            </button>
          )}
        </div>
        <p className="leading-relaxed text-fg-muted">{step.lesson.overview}</p>
        {step.lesson.sections.map((sec) => (
          <div key={sec.heading}>
            <h3 className="mb-1 text-base font-semibold text-fg">{sec.heading}</h3>
            <p className="leading-relaxed text-fg-muted">{sec.body}</p>
          </div>
        ))}
        {step.lesson.diagram && <Diagram id={step.lesson.diagram} />}
        <div>
          <h3 className="mb-2 text-sm font-medium text-fg">Key points</h3>
          <ul className="list-disc space-y-1 pl-5 text-sm text-fg-muted">
            {step.lesson.keyPoints.map((p) => <li key={p}>{p}</li>)}
          </ul>
        </div>
        <div className="rounded-xl bg-surface-2 p-4">
          <h3 className="mb-1 text-sm font-medium text-fg">Worked example</h3>
          <p className="text-sm text-fg-muted">{step.lesson.example}</p>
        </div>
        <div>
          <h3 className="mb-2 text-sm font-medium text-fg">Takeaways</h3>
          <ul className="list-disc space-y-1 pl-5 text-sm text-fg-muted">
            {step.lesson.takeaways.map((t) => <li key={t}>{t}</li>)}
          </ul>
        </div>
      </section>

      {step.lesson.faqs && step.lesson.faqs.length > 0 && (
        <section className="card space-y-5">
          <h2 className="font-semibold text-fg">Common questions, explained</h2>
          {step.lesson.faqs.map((f) => (
            <div key={f.q} className="space-y-2">
              <h3 className="font-medium text-accent">{f.q}</h3>
              <p className="whitespace-pre-line leading-relaxed text-fg-muted">{f.a}</p>
              {f.diagram && <Diagram id={f.diagram} />}
            </div>
          ))}
        </section>
      )}

      {step.tasks && step.tasks.length > 0 && (
        <section id="tasks" className="card space-y-4">
          <h2 className="font-semibold text-fg">Tasks to complete (10 marks)</h2>
          <p className="text-sm text-fg-muted">Complete each task and attach your evidence. Your tasks are marked when you submit.</p>
          <TaskPanel
            key={step.id}
            tasks={step.tasks}
            savedNotes={step.taskNotes}
            savedMarks={step.taskScore}
            savedFeedback={step.taskFeedback}
            maxMarks={10}
            canEdit={canResubmit(step.taskAttempts) && !j.closed}
            format={j.taskFormat ?? 'text'}
            runnable={/python/i.test(j.track ?? j.topic)}
            onSubmit={(notes, marks, feedback) =>
              updateStep(j.id, idx, (st) => ({ ...st, taskNotes: notes, taskScore: marks, taskFeedback: feedback, taskAttempts: st.taskAttempts + 1 }))
            }
          />
        </section>
      )}


      <section className="card grid gap-4 md:grid-cols-2">
        <Link to={`/journeys/${j.id}/steps/${step.number}/mcq`} className="rounded-xl border border-line p-4 transition hover:border-accent/50">
          <div className="flex items-center gap-2 font-medium text-fg"><ClipboardCheck size={16} className="text-accent" />MCQ assessment (out of 5)</div>
          <div className="mt-1 text-xs text-fg-muted">{mcqText} · Attempts {step.mcqAttempts}</div>
        </Link>
        <a href="#tasks" className="rounded-xl border border-line p-4 transition hover:border-accent/50">
          <div className="flex items-center gap-2 font-medium text-fg"><Wrench size={16} className="text-accent" />Tasks (out of 10)</div>
          <div className="mt-1 text-xs text-fg-muted">{taskText} · Attempts {step.taskAttempts}</div>
        </a>
      </section>

      <section id="print-area" className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-semibold text-fg"><FileText size={18} className="text-accent" />My notes</h2>
          <div className="flex gap-2">
            <button className="btn-ghost" onClick={() => { updateStep(j.id, idx, (st) => ({ ...st, notes })); setNotesDraft(null); }}>
              <Save size={16} />Save notes
            </button>
            <button className="btn-ghost" onClick={() => window.print()}><Printer size={16} />Save as PDF</button>
          </div>
        </div>
        <h3 className="hidden print:block text-lg font-bold">{j.topic}: {step.title}</h3>
        <textarea className="input min-h-32" placeholder="Write your own notes for this lesson..." value={notes} onChange={(e) => setNotesDraft(e.target.value)} />
      </section>

      <section className="card space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-semibold text-fg"><FileText size={18} className="text-accent" />Lesson summary</h2>
          <button className="btn-ghost" onClick={() => updateStep(j.id, idx, (st) => ({ ...st, summary: generateSummary(st) }))}>
            {step.summary ? 'Regenerate summary' : 'Generate summary'}
          </button>
        </div>
        {step.summary ? (
          <p className="whitespace-pre-line text-sm text-fg-muted">{step.summary}</p>
        ) : (
          <p className="text-sm text-fg-subtle">Generate a summary of this lesson's concepts, activities and results.</p>
        )}
      </section>

      <section className="card space-y-4">
        <h2 className="flex items-center gap-2 font-semibold text-fg">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-xs font-bold text-on-accent">N</span>
          Nova
        </h2>
        <div className="max-h-[36rem] space-y-4 overflow-y-auto pr-1">
          {step.chat.length === 0 && streaming === null && (
            <p className="text-sm text-fg-subtle">I'm Nova. Let's make sure every idea in this lesson is clear. What would you like to explore?</p>
          )}
          {step.chat.map((m, i) =>
            m.role === 'user' ? (
              <div key={i} className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap rounded-2xl bg-accent/25 px-4 py-2 text-sm text-fg">
                {m.text}
              </div>
            ) : (
              <div key={i} className="group text-fg-muted">
                <Markdown text={m.text} />
                {m.diagram && <div className="mt-3"><Diagram id={m.diagram} /></div>}
                <div className="mt-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                  <CopyButton text={m.text} />
                </div>
              </div>
            ),
          )}
          {streaming !== null && (
            <div className="text-fg-muted" aria-live="polite">
              {streaming ? <Markdown text={streaming} /> : <p className="animate-pulse text-sm">Nova is thinking...</p>}
            </div>
          )}
          <div ref={chatEndRef} />
        </div>
        <form onSubmit={ask} className="flex items-end gap-2">
          <textarea
            className="input max-h-40 min-h-[2.75rem] resize-none"
            rows={Math.min(6, Math.max(1, question.split('\n').length))}
            placeholder="Message Nova... (Enter to send, Shift+Enter for a new line)"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={onQuestionKey}
            maxLength={8000}
          />
          {thinking ? (
            <button className="btn" type="button" aria-label="Stop" title="Stop" onClick={() => stopRef.current?.abort()}>
              <Square size={16} />
            </button>
          ) : (
            <button className="btn" type="submit" aria-label="Send" disabled={!question.trim()}>
              <Send size={16} />
            </button>
          )}
        </form>
      </section>
    </div>
  );
}
