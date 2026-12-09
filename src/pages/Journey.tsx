import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Award, Bookmark, CheckCircle2, ChevronLeft, ChevronRight, Circle, ClipboardCheck, FileText, PlayCircle, Printer, Save, Send, Volume2, VolumeX, Wrench, type LucideIcon } from 'lucide-react';
import { setState, updateJourney, updateStep, useAppState } from '../store';
import { reenroll } from '../services/reenroll';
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
  pending: 'text-amber-300 bg-amber-300/10',
  in_progress: 'text-blue-300 bg-blue-300/10',
  completed: 'text-emerald-400 bg-emerald-400/10',
};
const ICON: Record<StepStatus, LucideIcon> = { pending: Circle, in_progress: PlayCircle, completed: CheckCircle2 };
const ASSESS: Record<AssessStatus, string> = { not_attempted: 'Not attempted', in_progress: 'In progress', completed: 'Completed', skipped: 'Skipped' };

export function JourneyRoadmap() {
  const { id } = useParams();
  const nav = useNavigate();
  const journey = useAppState().journeys.find((x) => x.id === id);
  if (!journey) {
    return <p className="text-slate-400">Journey not found. <Link className="text-purple-400" to="/">Back to dashboard</Link></p>;
  }
  const done = journey.steps.filter((s) => s.status === 'completed').length;
  const pct = Math.round((done / journey.steps.length) * 100);

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm text-pink-300">{journey.difficulty} · Learning Journey</p>
        <span className="mb-1 inline-block rounded-full bg-white/10 px-3 py-1 text-xs text-slate-300">{journeyBadge(journey)} · Attempt {journey.attempt ?? 1}</span>
        <h1 className="text-3xl font-bold text-white">{journey.topic}</h1>
        {journey.description && <p className="mt-1 text-slate-400">{journey.description}</p>}
      </header>

      <section className="card">
        <div className="flex justify-between text-sm">
          <span>{done} of {journey.steps.length} lessons completed</span>
          <span className="font-semibold text-white">{pct}%</span>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
          <div className="h-full bg-gradient-to-r from-purple-500 to-pink-500 transition-all" style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-3 flex flex-wrap justify-between gap-2 text-sm text-slate-300">
          <span>Total marks: <span className="font-semibold text-white">{journeyMarks(journey).total} / {journeyMarks(journey).max}</span> ({journeyMarks(journey).pct}%)</span>
          <span>Completion: <span className="font-semibold text-white">{journeyProgress(journey).pct}%</span></span>
        </div>
        <p className="mt-2 text-xs text-slate-500">A certificate is issued when every lesson is completed and total marks exceed 50%.</p>
      </section>

      {journey.closed && (
        <section className="card space-y-3 border-red-500/40">
          <div className="font-semibold text-white">This attempt is closed</div>
          <p className="text-sm text-slate-300">Your total marks did not reach the 50% needed for a certificate. Re-enroll to start a fresh attempt. This attempt stays in your history.</p>
          <button
            className="btn"
            onClick={() => {
              if (!window.confirm('Start a new attempt at this course?')) return;
              const fresh = reenroll(journey);
              setState((s) => ({ ...s, journeys: [fresh, ...s.journeys] }));
              nav(`/journeys/${fresh.id}`);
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
              <Link to={`/journeys/${journey.id}/steps/${s.number}`} className="card flex items-center gap-4 !p-4 transition hover:border-purple-500/50">
                <Icon size={20} className="text-purple-400" />
                <div className="min-w-0 flex-1">
                  <div className="text-xs text-slate-500">Lesson {s.number}{s.bookmarked ? ' · Bookmarked' : ''}</div>
                  <div className="truncate font-medium text-white">{s.title}</div>
                </div>
                <div className="hidden text-right text-xs text-slate-400 sm:block">Marks {m.total}/{m.max}</div>
                <span className={`rounded-full px-3 py-1 text-xs ${STYLE[s.status]}`}>{LABEL[s.status]}</span>
              </Link>
            </li>
          );
        })}
      </ol>

      {journeyCertificateEligible(journey) && (
        <Link to={`/certificates/${journey.id}`} className="card flex items-center gap-4 !p-4 transition hover:border-pink-500/50">
          <Award size={20} className="text-pink-400" />
          <div className="flex-1 font-medium text-white">Certificate ready for this journey</div>
        </Link>
      )}
      <Link to={`/journeys/${journey.id}/final`} className="card flex items-center gap-4 !p-4 transition hover:border-purple-500/50">
        <Award size={20} className="text-purple-400" />
        <div className="flex-1">
          <div className="font-medium text-white">Final comprehensive assessment</div>
          <div className="text-xs text-slate-400">
            {done === journey.steps.length ? 'Ready to take: 50 marks (20 MCQ and 30 tasks)' : `Available once every lesson is completed (${done}/${journey.steps.length})`}
          </div>
        </div>
      </Link>
    </div>
  );
}

export function StepWorkspace() {
  const { id, n } = useParams();
  const journey = useAppState().journeys.find((x) => x.id === id);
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

  if (!journey || !step) return <p className="text-slate-400">Lesson not found.</p>;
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
        chat: [...st.chat, { role: 'ai', text: `Sorry, I could not reach the AI teacher (${message}). Check VITE_ANTHROPIC_API_KEY in .env.local and try again.` }],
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
          <p className="text-sm text-pink-300">Lesson {step.number} of {total} · {LABEL[step.status]} · Marks {marks.total}/{marks.max}</p>
          <h1 className="text-3xl font-bold text-white">{step.title}</h1>
          <p className="mt-2 text-slate-400">{step.objective}</p>
        </div>
        <button className="btn-ghost shrink-0" onClick={() => updateStep(j.id, idx, (st) => ({ ...st, bookmarked: !st.bookmarked }))}>
          <Bookmark size={16} className={step.bookmarked ? 'fill-pink-400 text-pink-400' : ''} />
          {step.bookmarked ? 'Bookmarked' : 'Bookmark'}
        </button>
      </header>

      <section className="card space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-semibold text-white"><Wrench size={18} className="text-purple-400" />Lesson</h2>
          {preferences.readAloud && (
            <button type="button" className="btn-ghost" onClick={toggleReadAloud}>
              {speaking ? <VolumeX size={16} /> : <Volume2 size={16} />}{speaking ? 'Stop' : 'Read aloud'}
            </button>
          )}
        </div>
        <p className="leading-relaxed text-slate-300">{step.lesson.overview}</p>
        {step.lesson.sections.map((sec) => (
          <div key={sec.heading}>
            <h3 className="mb-1 text-base font-semibold text-white">{sec.heading}</h3>
            <p className="leading-relaxed text-slate-300">{sec.body}</p>
          </div>
        ))}
        {step.lesson.diagram && <Diagram id={step.lesson.diagram} />}
        <div>
          <h3 className="mb-2 text-sm font-medium text-white">Key points</h3>
          <ul className="list-disc space-y-1 pl-5 text-sm text-slate-300">
            {step.lesson.keyPoints.map((p) => <li key={p}>{p}</li>)}
          </ul>
        </div>
        <div className="rounded-xl bg-black/30 p-4">
          <h3 className="mb-1 text-sm font-medium text-white">Worked example</h3>
          <p className="text-sm text-slate-300">{step.lesson.example}</p>
        </div>
        <div>
          <h3 className="mb-2 text-sm font-medium text-white">Takeaways</h3>
          <ul className="list-disc space-y-1 pl-5 text-sm text-slate-300">
            {step.lesson.takeaways.map((t) => <li key={t}>{t}</li>)}
          </ul>
        </div>
      </section>

      {step.lesson.faqs && step.lesson.faqs.length > 0 && (
        <section className="card space-y-5">
          <h2 className="font-semibold text-white">Common questions, explained</h2>
          {step.lesson.faqs.map((f) => (
            <div key={f.q} className="space-y-2">
              <h3 className="font-medium text-pink-300">{f.q}</h3>
              <p className="whitespace-pre-line leading-relaxed text-slate-300">{f.a}</p>
              {f.diagram && <Diagram id={f.diagram} />}
            </div>
          ))}
        </section>
      )}

      {step.tasks && step.tasks.length > 0 && (
        <section id="tasks" className="card space-y-4">
          <h2 className="font-semibold text-white">Tasks to complete (10 marks)</h2>
          <p className="text-sm text-slate-400">Complete each task and attach your evidence. Your tasks are marked when you submit.</p>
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
        <Link to={`/journeys/${j.id}/steps/${step.number}/mcq`} className="rounded-xl border border-white/10 p-4 transition hover:border-purple-500/50">
          <div className="flex items-center gap-2 font-medium text-white"><ClipboardCheck size={16} className="text-purple-400" />MCQ assessment (out of 5)</div>
          <div className="mt-1 text-xs text-slate-400">{mcqText} · Attempts {step.mcqAttempts}</div>
        </Link>
        <a href="#tasks" className="rounded-xl border border-white/10 p-4 transition hover:border-purple-500/50">
          <div className="flex items-center gap-2 font-medium text-white"><Wrench size={16} className="text-purple-400" />Tasks (out of 10)</div>
          <div className="mt-1 text-xs text-slate-400">{taskText} · Attempts {step.taskAttempts}</div>
        </a>
      </section>

      <section id="print-area" className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-semibold text-white"><FileText size={18} className="text-purple-400" />My notes</h2>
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
          <h2 className="flex items-center gap-2 font-semibold text-white"><FileText size={18} className="text-purple-400" />Lesson summary</h2>
          <button className="btn-ghost" onClick={() => updateStep(j.id, idx, (st) => ({ ...st, summary: generateSummary(st) }))}>
            {step.summary ? 'Regenerate summary' : 'Generate summary'}
          </button>
        </div>
        {step.summary ? (
          <p className="whitespace-pre-line text-sm text-slate-300">{step.summary}</p>
        ) : (
          <p className="text-sm text-slate-500">Generate a summary of this lesson's concepts, activities and results.</p>
        )}
      </section>

      <section className="card space-y-4">
        <h2 className="font-semibold text-white">AI Mentor</h2>
        <div className="max-h-96 space-y-3 overflow-y-auto">
          {step.chat.length === 0 && <p className="text-sm text-slate-500">Ask anything about this lesson. Each lesson has its own separate conversation.</p>}
          {step.chat.map((m, i) => (
            <div key={i} className={`max-w-[85%] rounded-xl px-4 py-2 text-sm ${m.role === 'user' ? 'ml-auto bg-purple-600/30 text-white' : 'bg-white/5 text-slate-300'}`}>
              <div className="whitespace-pre-line">{m.text}</div>
              {m.diagram && <div className="mt-3"><Diagram id={m.diagram} /></div>}
            </div>
          ))}
        </div>
        {thinking && <p className="text-sm text-slate-400">AI Mentor is thinking...</p>}
        <form onSubmit={ask} className="flex gap-2">
          <input className="input" placeholder="Ask about this lesson..." value={question} onChange={(e) => setQuestion(e.target.value)} />
          <button className="btn" type="submit" aria-label="Send"><Send size={16} /></button>
        </form>
      </section>
    </div>
  );
}
