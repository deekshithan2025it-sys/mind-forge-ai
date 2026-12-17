import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FileText,
  Flag,
  Lightbulb,
  ListChecks,
  Lock,
  Mountain,
  NotebookPen,
  Play,
  Printer,
  RotateCcw,
  Save,
  Send,
  Sparkles,
  Square,
  Trophy,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { myJourney, setState, updateStep, useAppState } from '../store';
import { reenroll } from '../services/reenroll';
import { createRemoteJourney, reportSyncError } from '../services/sync';
import { generateSummary } from '../services/simulatedAI';
import { replyTo, updateLearnerNotes } from '../services/tutor';
import { Markdown } from '../components/Markdown';
import { CopyButton } from '../components/CopyButton';
import { SourceList } from '../components/SourceList';
import { VoiceButton } from '../components/VoiceButton';
import { marksOf } from '../services/marks';
import { canResubmit, journeyBadge, journeyCertificateEligible, journeyMarks, journeyProgress } from '../services/completion';
import { lessonSpeechText, speakText, stopReading } from '../services/speech';
import { Diagram } from '../components/Diagram';
import { TaskPanel } from '../components/TaskPanel';
import { BackLink, Bar, EmptyState, Ring } from '../components/ui';
import { Glows } from '../components/Art';
import type { AssessStatus, ChatMessage, StepStatus } from '../types';

const LABEL: Record<StepStatus, string> = { pending: 'Pending', in_progress: 'In Progress', completed: 'Completed' };
const STYLE: Record<StepStatus, string> = {
  pending: 'chip',
  in_progress: 'chip-accent',
  completed: 'chip !border-success/30 !bg-success/10 !text-success',
};
const ASSESS: Record<AssessStatus, string> = { not_attempted: 'Not attempted', in_progress: 'In progress', completed: 'Completed', skipped: 'Skipped' };

export function JourneyRoadmap() {
  const { id } = useParams();
  const nav = useNavigate();
  const journey = myJourney(useAppState(), id);
  if (!journey) {
    return <EmptyState icon={Flag} title="Journey not found" text="It may belong to another account or have been removed." action={<Link className="btn" to="/">Back to dashboard</Link>} />;
  }
  const done = journey.steps.filter((s) => s.status === 'completed').length;
  const pct = Math.round((done / journey.steps.length) * 100);
  const marks = journeyMarks(journey);
  const allDone = done === journey.steps.length;
  const current = journey.steps.find((s) => s.status !== 'completed');

  return (
    <div className="space-y-8">
      <BackLink to="/">Dashboard</BackLink>

      {/* Hero */}
      <section className="rise relative overflow-hidden rounded-2xl border border-line/70 bg-surface/70 p-6 shadow-card sm:p-8">
        <Glows />
        <div className="relative grid gap-8 md:grid-cols-[1fr_auto] md:items-center">
          <div className="min-w-0 space-y-4">
            <div className="flex flex-wrap gap-2">
              <span className="chip-accent">{journey.difficulty}</span>
              <span className="chip">{journeyBadge(journey)}</span>
              <span className="chip">Attempt {journey.attempt ?? 1}</span>
            </div>
            <h1 className="display text-4xl leading-tight sm:text-[1.75rem]">{journey.topic}</h1>
            {journey.description && <p className="max-w-2xl text-fg-muted">{journey.description}</p>}
            <div className="flex flex-wrap gap-6 pt-2 text-sm">
              <div>
                <div className="font-display text-2xl font-semibold text-fg">{done}<span className="text-base text-fg-subtle">/{journey.steps.length}</span></div>
                <div className="text-xs text-fg-subtle">lessons completed</div>
              </div>
              <div>
                <div className="font-display text-2xl font-semibold text-fg">{marks.total}<span className="text-base text-fg-subtle">/{marks.max}</span></div>
                <div className="text-xs text-fg-subtle">total marks ({marks.pct}%)</div>
              </div>
              <div>
                <div className="font-display text-2xl font-semibold text-fg">{journeyProgress(journey).pct}%</div>
                <div className="text-xs text-fg-subtle">completion</div>
              </div>
            </div>
            {current && !journey.closed && (
              <Link to={`/journeys/${journey.id}/steps/${current.number}`} className="btn group mt-2 !px-6 !py-3">
                <Play size={16} className="fill-current" />
                {current.status === 'pending' && done === 0 ? 'Start lesson 1' : `Continue lesson ${current.number}`}
                <ArrowRight size={16} className="transition group-hover:translate-x-1" />
              </Link>
            )}
          </div>
          <Ring pct={pct} size={168} stroke={13}>
            <span className="font-display text-4xl font-semibold text-fg">{pct}%</span>
            <span className="text-[10px] font-bold uppercase tracking-widest text-fg-subtle">lessons</span>
          </Ring>
        </div>
        <p className="relative mt-6 text-xs text-fg-subtle">A certificate is issued when every lesson is completed with at least 50% of the total marks.</p>
      </section>

      {journey.closed && (
        <section className="card space-y-3 !border-danger/40">
          <div className="flex items-center gap-2 font-semibold text-fg"><Lock size={18} className="text-danger" />This attempt is closed</div>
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
            <RotateCcw size={16} />Re-enroll
          </button>
        </section>
      )}

      {/* Roadmap path */}
      <section className="space-y-4">
        <h2 className="section-title flex items-center gap-2"><Mountain size={20} className="text-accent" />Your roadmap</h2>
        <ol className="relative">
          {/* the vertical path */}
          <span aria-hidden="true" className="absolute bottom-6 left-[27px] top-6 w-1 rounded-full bg-surface-2" />
          <span aria-hidden="true" className="absolute left-[27px] top-6 w-1 rounded-full bg-accent transition-all duration-1000" style={{ height: `calc((100% - 3rem) * ${done / journey.steps.length})` }} />

          {journey.steps.map((s, i) => {
            const m = marksOf(s);
            const isCurrent = current?.id === s.id;
            return (
              <li key={s.id} className="rise relative pb-3" style={{ animationDelay: `${Math.min(i, 10) * 40}ms` }}>
                <Link to={`/journeys/${journey.id}/steps/${s.number}`} className="group flex items-center gap-4">
                  <span
                    className={`relative z-10 flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border-2 font-display text-lg font-semibold transition group-hover:scale-105 ${
                      s.status === 'completed'
                        ? 'border-accent bg-accent text-on-accent'
                        : isCurrent
                          ? 'border-accent bg-canvas text-accent shadow-glow'
                          : 'border-line bg-surface text-fg-subtle'
                    }`}
                  >
                    {isCurrent && <span className="pulse-ring absolute inset-0 rounded-2xl border-2 border-accent" aria-hidden="true" />}
                    {s.status === 'completed' ? <Check size={22} strokeWidth={3} /> : s.number}
                  </span>
                  <div className={`card card-interactive flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-2 !p-4 ${isCurrent ? '!border-accent/50' : ''}`}>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-fg-subtle">
                        Lesson {s.number}
                        {s.bookmarked && <Bookmark size={12} className="fill-accent text-accent" />}
                        {isCurrent && <span className="text-accent">· You are here</span>}
                      </div>
                      <div className="truncate font-semibold text-fg">{s.title}</div>
                    </div>
                    <div className="hidden text-right text-xs text-fg-subtle sm:block">
                      <div className="font-semibold text-fg">{m.total}<span className="text-fg-subtle">/{m.max}</span></div>
                      marks
                    </div>
                    <span className={STYLE[s.status]}>{LABEL[s.status]}</span>
                  </div>
                </Link>
              </li>
            );
          })}

          {/* Summit: final assessment */}
          <li className="relative">
            <Link to={`/journeys/${journey.id}/final`} className="group flex items-center gap-4">
              <span className={`relative z-10 flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border-2 transition group-hover:scale-105 ${allDone ? 'border-ember bg-ember text-white shadow-ember' : 'border-line bg-surface text-fg-subtle'}`}>
                {allDone ? <Trophy size={22} /> : <Lock size={20} />}
              </span>
              <div className={`card card-interactive flex-1 !p-4 ${allDone ? '!border-line bg-surface' : ''}`}>
                <div className="font-semibold text-fg">Final comprehensive assessment</div>
                <div className="text-xs text-fg-muted">
                  {allDone ? 'Ready to take: 50 marks (20 MCQ and 30 tasks)' : `Available once every lesson is completed (${done}/${journey.steps.length})`}
                </div>
              </div>
            </Link>
          </li>
        </ol>
      </section>

      {journeyCertificateEligible(journey) && (
        <Link to={`/certificates/${journey.id}`} className="group relative flex items-center gap-5 overflow-hidden rounded-2xl border border-line bg-surface p-5 shadow-ember transition hover:-translate-y-0.5">
          <span className="pop-in flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-ember text-white"><Award size={26} /></span>
          <div className="flex-1">
            <div className="font-display text-lg font-semibold text-fg">Certificate ready for this journey</div>
            <div className="text-sm text-fg-muted">View, print or save it as a PDF.</div>
          </div>
          <ArrowRight className="text-ember transition group-hover:translate-x-1" />
        </Link>
      )}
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
  const [notesDraft, setNotesDraft] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const { preferences } = useAppState();
  const chatEnd = useRef<HTMLDivElement>(null);

  // Stop read-aloud, and any answer being written, when leaving the page.
  useEffect(() => () => {
    stopReading();
    stopRef.current?.abort();
  }, []);

  // Opening a lesson starts it. No lesson is locked.
  useEffect(() => {
    if (journey && step && step.status === 'pending') {
      updateStep(journey.id, idx, (st) => ({ ...st, status: 'in_progress' }));
    }
  }, [journey, step, idx]);

  // Keep the newest part of the conversation in view while Nova writes.
  const chatLength = step?.chat.length ?? 0;
  useEffect(() => {
    if (chatLength > 0 || streaming !== null) chatEnd.current?.scrollIntoView({ block: 'nearest' });
  }, [chatLength, streaming]);

  if (!journey || !step) return <EmptyState icon={Flag} title="Lesson not found" action={<Link className="btn" to="/">Back to dashboard</Link>} />;
  const lessonForSpeech = step.lesson;

  function toggleReadAloud() {
    if (speaking) {
      stopReading();
      setSpeaking(false);
      return;
    }
    setSpeaking(speakText(lessonSpeechText(lessonForSpeech), () => setSpeaking(false), preferences.readAloudAccent, lessonForSpeech.language));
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
      const reply = await replyTo(text, current, j.topic, history, { steps: j.steps, index: idx, journeyId: j.id }, {
        onText: (soFar) => setStreaming(soFar),
        signal: controller.signal,
      });
      if (!reply.text.trim()) return; // Stopped before anything was written.
      // The server stores up to 20000 characters per message.
      const answer: ChatMessage = {
        role: 'ai',
        text: reply.text.slice(0, 20000),
        diagram: reply.diagram,
        ...(reply.memory ? { memory: reply.memory } : {}),
        ...(reply.sources?.length ? { sources: reply.sources } : {}),
      };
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
      {/* Top navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BackLink to={`/journeys/${j.id}`}>Roadmap</BackLink>
        <div className="flex gap-2">
          {idx > 0 && <Link to={`/journeys/${j.id}/steps/${idx}`} className="btn-ghost"><ChevronLeft size={16} />Previous</Link>}
          {idx < total - 1 ? (
            <Link to={`/journeys/${j.id}/steps/${idx + 2}`} className="btn-secondary">Next lesson <ChevronRight size={16} /></Link>
          ) : (
            <Link to={`/journeys/${j.id}/final`} className="btn-ember">Final assessment <ChevronRight size={16} /></Link>
          )}
        </div>
      </div>

      {/* Lesson progress strip */}
      <nav aria-label="Lessons" className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 py-1">
        {j.steps.map((s, i) => (
          <Link
            key={s.id}
            to={`/journeys/${j.id}/steps/${s.number}`}
            title={s.title}
            aria-current={i === idx ? 'step' : undefined}
            className={`flex h-9 min-w-9 shrink-0 items-center justify-center rounded-xl px-2 text-xs font-bold transition ${
              i === idx ? 'bg-accent text-on-accent shadow-glow' : s.status === 'completed' ? 'bg-accent/15 text-accent hover:bg-accent/25' : 'bg-surface-2/70 text-fg-subtle hover:text-fg'
            }`}
          >
            {s.status === 'completed' && i !== idx ? <Check size={14} strokeWidth={3} /> : s.number}
          </Link>
        ))}
      </nav>

      {/* Lesson header */}
      <header className="rise relative overflow-hidden rounded-2xl border border-line/70 bg-surface/70 p-6 shadow-card sm:p-8">
        <Glows />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 max-w-3xl space-y-3">
            <div className="flex flex-wrap gap-2">
              <span className="chip-accent">Lesson {step.number} of {total}</span>
              <span className={STYLE[step.status]}>{LABEL[step.status]}</span>
              <span className="chip">Marks {marks.total}/{marks.max}</span>
            </div>
            <h1 className="display text-3xl leading-tight sm:text-4xl">{step.title}</h1>
            <p className="flex items-start gap-2 text-fg-muted"><Flag size={16} className="mt-1 shrink-0 text-ember" />{step.objective}</p>
          </div>
          <div className="flex gap-2">
            {preferences.readAloud && (
              <button type="button" className={speaking ? 'btn' : 'btn-secondary'} onClick={toggleReadAloud}>
                {speaking ? <VolumeX size={16} /> : <Volume2 size={16} />}{speaking ? 'Stop' : 'Read aloud'}
              </button>
            )}
            <button className="btn-secondary" aria-pressed={step.bookmarked} onClick={() => updateStep(j.id, idx, (st) => ({ ...st, bookmarked: !st.bookmarked }))}>
              <Bookmark size={16} className={step.bookmarked ? 'fill-accent text-accent' : ''} />
              {step.bookmarked ? 'Bookmarked' : 'Bookmark'}
            </button>
          </div>
        </div>
      </header>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-6">
          {/* Lesson content */}
          <article className="card space-y-7 !p-6 sm:!p-8">
            <h2 className="eyebrow"><Wrench size={13} />Lesson</h2>
            <p className="font-display text-lg leading-relaxed text-fg sm:text-xl">{step.lesson.overview}</p>
            {step.lesson.sections.map((sec, i) => (
              <section key={sec.heading} className="relative border-l-2 border-line pl-5">
                <span className="absolute -left-[9px] top-0.5 flex h-4 w-4 items-center justify-center rounded-full border-2 border-accent bg-canvas" aria-hidden="true">
                  <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                </span>
                <div className="text-[11px] font-bold uppercase tracking-wider text-fg-subtle">Part {i + 1}</div>
                <h3 className="mb-2 text-lg font-bold">{sec.heading}</h3>
                <p className="leading-relaxed text-fg-muted">{sec.body}</p>
              </section>
            ))}
            {step.lesson.diagram && <Diagram id={step.lesson.diagram} />}

            <div className="grid gap-4 md:grid-cols-2">
              <div className="panel">
                <h3 className="mb-3 flex items-center gap-2 text-sm font-bold"><ListChecks size={16} className="text-accent" />Key points</h3>
                <ul className="space-y-2 text-sm text-fg-muted">
                  {step.lesson.keyPoints.map((p) => (
                    <li key={p} className="flex gap-2"><CheckCircle2 size={15} className="mt-0.5 shrink-0 text-accent" />{p}</li>
                  ))}
                </ul>
              </div>
              <div className="panel">
                <h3 className="mb-3 flex items-center gap-2 text-sm font-bold"><Sparkles size={16} className="text-ember" />Takeaways</h3>
                <ul className="space-y-2 text-sm text-fg-muted">
                  {step.lesson.takeaways.map((t) => (
                    <li key={t} className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-ember" />{t}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="relative overflow-hidden rounded-2xl border border-sky/30 bg-sky/[0.07] p-5">
              <h3 className="mb-2 flex items-center gap-2 text-sm font-bold"><Lightbulb size={16} className="text-sky" />Worked example</h3>
              <p className="text-sm leading-relaxed text-fg-muted">{step.lesson.example}</p>
            </div>
          </article>

          {step.lesson.faqs && step.lesson.faqs.length > 0 && (
            <section className="card space-y-3 !p-6 sm:!p-8">
              <h2 className="section-title">Common questions, explained</h2>
              {step.lesson.faqs.map((f) => (
                <details key={f.q} className="group rounded-2xl border border-line/70 bg-surface-2/40 p-4 open:border-accent/40">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-fg">
                    {f.q}
                    <ChevronRight size={18} className="shrink-0 text-accent transition group-open:rotate-90" />
                  </summary>
                  <div className="mt-3 space-y-3">
                    <p className="whitespace-pre-line leading-relaxed text-fg-muted">{f.a}</p>
                    {f.diagram && <Diagram id={f.diagram} />}
                  </div>
                </details>
              ))}
            </section>
          )}

          {step.tasks && step.tasks.length > 0 && (
            <section id="tasks" className="card scroll-mt-24 space-y-4 !p-6 sm:!p-8">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <h2 className="section-title flex items-center gap-2"><Wrench size={20} className="text-accent" />Tasks to complete</h2>
                <span className="chip-accent">10 marks</span>
              </div>
              <p className="text-sm text-fg-muted">Complete each task and attach your evidence. Your tasks are marked when you submit.</p>
              <TaskPanel
                key={step.id}
                tasks={step.tasks}
                savedNotes={step.taskNotes}
                savedMarks={step.taskScore}
                savedFeedback={step.taskFeedback}
                maxMarks={10}
                ai={{ journeyId: j.id, topic: j.topic, step: step.number, lessonTitle: step.title }}
                canEdit={canResubmit(step.taskAttempts) && !j.closed}
                format={j.taskFormat ?? 'text'}
                runnable={/python/i.test(j.track ?? j.topic)}
                onSubmit={(notes, marks, feedback) =>
                  updateStep(j.id, idx, (st) => ({ ...st, taskNotes: notes, taskScore: marks, taskFeedback: feedback, taskAttempts: st.taskAttempts + 1 }))
                }
              />
            </section>
          )}

          {/* Nova, the AI assistant */}
          <section className="card space-y-4 !p-6 sm:!p-8">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent font-display text-lg font-semibold text-on-accent shadow-glow">N</span>
              <div>
                <h2 className="section-title">Nova</h2>
                <p className="text-xs text-fg-subtle">Your AI assistant. Each lesson has its own separate conversation.</p>
              </div>
            </div>
            <div className="max-h-[36rem] space-y-4 overflow-y-auto rounded-2xl bg-canvas/40 p-4">
              {step.chat.length === 0 && streaming === null && (
                <p className="py-6 text-center text-sm text-fg-subtle">I'm Nova. Let's make sure every idea in this lesson is clear. What would you like to explore?</p>
              )}
              {step.chat.map((m, i) =>
                m.role === 'user' ? (
                  <div key={i} data-no-translate className="page-enter ml-auto w-fit max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-accent px-4 py-3 text-sm text-on-accent">
                    {m.text}
                  </div>
                ) : (
                  <div key={i} className="page-enter group max-w-[92%] rounded-2xl rounded-bl-md border border-line/70 bg-surface px-4 py-3 text-fg-muted">
                    <div data-no-translate><Markdown text={m.text} /></div>
                    {m.diagram && <div className="mt-3"><Diagram id={m.diagram} /></div>}
                    <SourceList sources={m.sources} />
                    <div className="mt-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                      <CopyButton text={m.text} />
                    </div>
                  </div>
                ),
              )}
              {streaming !== null && (
                <div className="max-w-[92%] rounded-2xl rounded-bl-md border border-accent/30 bg-surface px-4 py-3 text-fg-muted" aria-live="polite">
                  {streaming ? (
                    <div data-no-translate><Markdown text={streaming} /></div>
                  ) : (
                    <div className="flex items-center gap-1.5" role="status" aria-label="Nova is thinking">
                      {[0, 1, 2].map((k) => <span key={k} className="h-2 w-2 animate-bounce rounded-full bg-accent" style={{ animationDelay: `${k * 150}ms` }} />)}
                    </div>
                  )}
                </div>
              )}
              <div ref={chatEnd} />
            </div>
            <form onSubmit={ask} className="flex items-end gap-2">
              <textarea
                className="input max-h-40 min-h-[2.75rem] resize-none"
                rows={Math.min(6, Math.max(1, question.split('\n').length))}
                placeholder="Message Nova... (Enter to send, Shift+Enter for a new line)"
                aria-label="Message Nova"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={onQuestionKey}
                maxLength={8000}
              />
              <VoiceButton value={question} onChange={setQuestion} stop={thinking} />
              {thinking ? (
                <button className="btn-ember !px-4" type="button" aria-label="Stop" title="Stop" onClick={() => stopRef.current?.abort()}>
                  <Square size={16} className="fill-current" />
                </button>
              ) : (
                <button className="btn !px-4" type="submit" aria-label="Send" disabled={!question.trim()}>
                  <Send size={16} />
                </button>
              )}
            </form>
          </section>
        </div>

        {/* Side rail */}
        <aside className="space-y-6 xl:sticky xl:top-6 xl:self-start">
          <section className="card space-y-3 !p-5">
            <h2 className="eyebrow"><Flag size={13} />Checkpoints</h2>
            <Link to={`/journeys/${j.id}/steps/${step.number}/mcq`} className="group flex items-center gap-3 rounded-2xl border border-line/70 bg-surface-2/40 p-4 transition hover:border-accent/50">
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${step.mcqStatus === 'completed' ? 'bg-success/15 text-success' : 'bg-accent/15 text-accent'}`}><ClipboardCheck size={18} /></span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-fg">MCQ assessment <span className="font-normal text-fg-subtle">· out of 5</span></div>
                <div className="text-xs text-fg-muted">{mcqText} · Attempts {step.mcqAttempts}</div>
              </div>
              <ChevronRight size={16} className="text-fg-subtle transition group-hover:translate-x-0.5 group-hover:text-accent" />
            </Link>
            <a href="#tasks" className="group flex items-center gap-3 rounded-2xl border border-line/70 bg-surface-2/40 p-4 transition hover:border-accent/50">
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${step.taskScore !== undefined ? 'bg-success/15 text-success' : 'bg-ember/15 text-ember'}`}><Wrench size={18} /></span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-fg">Tasks <span className="font-normal text-fg-subtle">· out of 10</span></div>
                <div className="text-xs text-fg-muted">{taskText} · Attempts {step.taskAttempts}</div>
              </div>
              <ChevronRight size={16} className="text-fg-subtle transition group-hover:translate-x-0.5 group-hover:text-accent" />
            </a>
            <div className="pt-1">
              <div className="mb-1.5 flex justify-between text-xs text-fg-subtle"><span>Lesson marks</span><span className="font-semibold text-fg">{marks.total}/{marks.max}</span></div>
              <Bar value={marks.total} max={marks.max} />
            </div>
          </section>

          <section id="print-area" className="card space-y-3 !p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="eyebrow"><NotebookPen size={13} />My notes</h2>
              <div className="flex gap-1">
                <button className="icon-btn !h-8 !w-8" title="Save notes" aria-label="Save notes" onClick={() => { updateStep(j.id, idx, (st) => ({ ...st, notes })); setNotesDraft(null); }}>
                  <Save size={15} />
                </button>
                <button className="icon-btn !h-8 !w-8" title="Save as PDF" aria-label="Save as PDF" onClick={() => window.print()}><Printer size={15} /></button>
              </div>
            </div>
            <h3 className="hidden text-lg font-bold print:block">{j.topic}: {step.title}</h3>
            <textarea className="input min-h-40 text-sm" placeholder="Write your own notes for this lesson..." value={notes} onChange={(e) => setNotesDraft(e.target.value)} />
            {notesDraft !== null && notesDraft !== (step.notes ?? '') && <p className="text-[11px] text-warning">Unsaved changes</p>}
          </section>

          <section className="card space-y-3 !p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="eyebrow"><FileText size={13} />Summary</h2>
              <button className="btn-ghost !px-3 !py-1.5 text-xs" onClick={() => updateStep(j.id, idx, (st) => ({ ...st, summary: generateSummary(st) }))}>
                <Sparkles size={13} />{step.summary ? 'Regenerate' : 'Generate'}
              </button>
            </div>
            {step.summary ? (
              <p className="whitespace-pre-line text-sm leading-relaxed text-fg-muted">{step.summary}</p>
            ) : (
              <p className="text-sm text-fg-subtle">Generate a summary of this lesson's concepts, activities and results.</p>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
