import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Award, Bookmark, CheckCircle2, ChevronLeft, ChevronRight, Circle, ClipboardCheck, FileText, PlayCircle, Printer, Save, Send, Volume2, VolumeX, Wrench, type LucideIcon } from 'lucide-react';
import { myJourney, setState, updateJourney, updateStep, useAppState } from '../store';
import { reenroll } from '../services/reenroll';
import { createRemoteJourney, reportSyncError } from '../services/sync';
import { generateSummary } from '../services/simulatedAI';
import { replyTo } from '../services/tutor';
import { marksOf } from '../services/marks';
import { canResubmit, finalTaken, journeyBadge, journeyCertificateEligible, journeyMarks, journeyProgress } from '../services/completion';
import { lessonSpeechText, speak, stopSpeaking } from '../services/speech';
import { Diagram } from '../components/Diagram';
import { TaskPanel } from '../components/TaskPanel';
import type { AssessStatus, StepStatus } from '../types';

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
  const [notesDraft, setNotesDraft] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const { preferences } = useAppState();

  // Stop read-aloud when leaving the page.
  useEffect(() => () => stopSpeaking(), []);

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

  async function ask(e: FormEvent) {
    e.preventDefault();
    const text = question.trim();
    if (!text || thinking) return;
    const current = step!;
    const history = current.chat;
    updateStep(j.id, idx, (st) => ({ ...st, chat: [...st.chat, { role: 'user', text }] }));
    setQuestion('');
    setThinking(true);
    try {
      const reply = await replyTo(text, current, j.topic, history);
      updateStep(j.id, idx, (st) => ({ ...st, chat: [...st.chat, { role: 'ai', text: reply.text, diagram: reply.diagram }] }));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'unknown error';
      updateStep(j.id, idx, (st) => ({
        ...st,
        chat: [...st.chat, { role: 'ai', text: `Sorry, I could not reach the AI teacher (${message}). Check that ANTHROPIC_API_KEY is set in backend/.env and try again.` }],
      }));
    } finally {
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
        <h2 className="font-semibold text-fg">AI Mentor</h2>
        <div className="max-h-96 space-y-3 overflow-y-auto">
          {step.chat.length === 0 && <p className="text-sm text-fg-subtle">Ask anything about this lesson. Each lesson has its own separate conversation.</p>}
          {step.chat.map((m, i) => (
            <div key={i} className={`max-w-[85%] rounded-xl px-4 py-2 text-sm ${m.role === 'user' ? 'ml-auto bg-accent/30 text-fg' : 'bg-surface-2 text-fg-muted'}`}>
              <div className="whitespace-pre-line">{m.text}</div>
              {m.diagram && <div className="mt-3"><Diagram id={m.diagram} /></div>}
            </div>
          ))}
        </div>
        {thinking && <p className="text-sm text-fg-muted">AI Mentor is thinking...</p>}
        <form onSubmit={ask} className="flex gap-2">
          <input className="input" placeholder="Ask about this lesson..." value={question} onChange={(e) => setQuestion(e.target.value)} />
          <button className="btn" type="submit" aria-label="Send"><Send size={16} /></button>
        </form>
      </section>
    </div>
  );
}
