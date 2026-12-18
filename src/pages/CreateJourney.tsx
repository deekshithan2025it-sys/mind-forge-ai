import { useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, ArrowRight, Award, BookOpen, BrainCircuit, Check, Code2, Compass, Cpu, FlaskConical, GraduationCap, Languages, Laptop, Loader2, Palette, Sparkles, Wand2 } from 'lucide-react';
import { currentSession, myJourneys, setState, useAppState } from '../store';
import type { Journey } from '../types';
import { ApiError } from '../services/api';
import { createRemoteJourney } from '../services/sync';
import { classifyTopic, taskFormatFor, type Angle, type Classification } from '../services/classify';
import { generateJourney } from '../services/simulatedAI';
import { generateJourneyAI } from '../services/aiCurriculum';
import { aiEnabled } from '../services/llm';
import { COURSE_LANGUAGES } from '../services/languages';
import { PageHeader } from '../components/ui';
import { VoiceButton } from '../components/VoiceButton';

const BUCKET_TITLE = { skill: 'Practical skill', subject: 'Broad subject', object: 'Physical object (knowledge track)' };
const BUCKET_ICON = { skill: Wand2, subject: Compass, object: Cpu };
const LEVELS = [
  { value: 'Beginner', hint: 'New to it' },
  { value: 'Intermediate', hint: 'Know the basics' },
  { value: 'Advanced', hint: 'Go deep' },
];
const EXAMPLES = ['Python', 'Artificial Intelligence', 'Photography', 'Laptop'];

// Discovery cards. Clicking one only fills the topic box; the usual "Check topic" step still runs.
const BLUE = 'bg-accent/10 text-accent';
const LAVENDER = 'bg-violet-500/10 text-violet-500';
const CATEGORIES = [
  { title: 'AI & Machine Learning', text: 'Explore intelligent systems and AI concepts.', icon: BrainCircuit, tone: BLUE },
  { title: 'Programming & Development', text: 'Build practical coding and development skills.', icon: Code2, tone: LAVENDER },
  { title: 'Technology & Gadgets', text: 'Understand modern technologies and devices.', icon: Laptop, tone: BLUE },
  { title: 'Creative Skills', text: 'Discover photography, design and creative tools.', icon: Palette, tone: LAVENDER },
  { title: 'Science & Innovation', text: 'Explore scientific ideas and innovation.', icon: FlaskConical, tone: BLUE },
  { title: 'Career & Professional Skills', text: 'Develop useful professional skills.', icon: GraduationCap, tone: LAVENDER },
];

// A course stream can be chosen once. To study it again the learner re-enrols from that journey.
// The AI words the streams a little differently each time ("Build a chatbot with an LLM API" /
// "Build a chatbot using LLM APIs"), so streams are compared by their main words, not letter for letter.
const FILLER = new Set(['a', 'an', 'the', 'with', 'using', 'use', 'to', 'for', 'of', 'and', 'in', 'on', 'from', 'by', 'your', 'own', 'simple', 'basic', 'basics', 'introduction', 'intro']);

function streamWords(name: string): Set<string> {
  const words = name.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w && !FILLER.has(w));
  // Rough word stems, so "chatbots"/"chatbot" and "building"/"build" count as the same word.
  const stem = (w: string) => (w.length > 5 && w.endsWith('ing') ? w.slice(0, -3) : w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w);
  return new Set(words.map(stem));
}

function sameStream(a: string, b: string): boolean {
  const x = streamWords(a);
  const y = streamWords(b);
  if (x.size === 0 || y.size === 0) return false;
  const shared = [...x].filter((w) => y.has(w)).length;
  return shared / (x.size + y.size - shared) >= 0.6;
}

// The server keeps a stream name of up to 80 characters and a topic of up to 200.
const TRACK_MAX = 80;
const TOPIC_MAX = 200;

/** Shortens a long stream name at a word boundary so the journey can be saved. */
function fitTrack(name: string): string {
  const s = name.replace(/\s+/g, ' ').trim();
  if (s.length <= TRACK_MAX) return s;
  const cut = s.slice(0, TRACK_MAX - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > TRACK_MAX / 2 ? cut.slice(0, space) : cut).replace(/[\s,;:.\-–—(]+$/, '')}…`;
}

function enrolledIn(journeys: Journey[], track: string): Journey | undefined {
  if (!track.trim()) return undefined;
  // Newest first, so the link goes to the latest attempt.
  return [...journeys]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .find((j) => sameStream(j.track ?? j.topic, track));
}

function AlreadyChosen({ journey }: { journey: Journey }) {
  return (
    <p className="notice-accent page-enter" role="status">
      <AlertCircle size={16} className="mt-0.5 shrink-0" />
      <span>
        You have already chosen <strong>{journey.track ?? journey.topic}</strong>, so it cannot be chosen again.{' '}
        <Link to={`/journeys/${journey.id}`} className="font-semibold text-accent underline">
          {journey.closed ? 'Open it to re-enrol' : 'Continue that journey'}
        </Link>
        {' '}or choose a different stream.
      </span>
    </p>
  );
}

function Steps({ at }: { at: number }) {
  const labels = ['Choose a topic', 'Shape your path', 'Forge the journey'];
  return (
    <ol className="flex items-center gap-2 text-xs font-semibold sm:gap-3">
      {labels.map((l, i) => (
        <li key={l} className="flex items-center gap-2 sm:gap-3">
          <span className={`flex h-7 w-7 items-center justify-center rounded-full border text-[11px] transition ${i < at ? 'border-accent bg-accent text-on-accent' : i === at ? 'border-accent text-accent shadow-glow' : 'border-line text-fg-subtle'}`}>
            {i < at ? <Check size={13} strokeWidth={3} /> : i + 1}
          </span>
          <span className={`hidden sm:inline ${i === at ? 'text-fg' : 'text-fg-subtle'}`}>{l}</span>
          {i < labels.length - 1 && <span className={`h-px w-6 sm:w-10 ${i < at ? 'bg-accent' : 'bg-line'}`} />}
        </li>
      ))}
    </ol>
  );
}

export function CreateJourney() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [topic, setTopic] = useState(params.get('topic') ?? '');
  const [description, setDescription] = useState('');
  const [difficulty, setDifficulty] = useState('Beginner');
  // The course's teaching language. Separate from the interface language in Settings.
  const [language, setLanguage] = useState<string>('English');
  const [result, setResult] = useState<Classification | null>(null);
  const [choice, setChoice] = useState('');
  const [checking, setChecking] = useState(false);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const topicInput = useRef<HTMLInputElement>(null);

  // Fill the topic from a category card and bring the input back into view, ready to check or refine.
  function pickCategory(title: string) {
    setTopic(title);
    setError('');
    topicInput.current?.focus({ preventScroll: true });
    topicInput.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  const journeys = myJourneys(useAppState());

  async function check(e: FormEvent) {
    e.preventDefault();
    if (topic.trim().length < 2) return setError('Enter a topic with at least 2 characters.');
    setError('');
    setChecking(true);
    try {
      const c = await classifyTopic(topic.trim());
      setResult(c);
      // Pre-select the first stream the learner has not chosen yet.
      setChoice((c.angles.find((a) => !enrolledIn(journeys, a.label) && !enrolledIn(journeys, a.title)) ?? c.angles[0])?.title ?? '');
    } catch {
      setError('Could not check this topic. Please try again.');
    } finally {
      setChecking(false);
    }
  }

  // stream: the topic itself (skill or object), or the chosen stream (English title and the label shown).
  async function create(stream: string | Angle, certified: boolean) {
    if (!result) return;
    const english = typeof stream === 'string' ? stream : stream.title;
    // The journey keeps the stream as the learner saw it, in their language.
    const track = fitTrack(typeof stream === 'string' ? stream : stream.label);
    const existing = enrolledIn(journeys, track) ?? enrolledIn(journeys, english);
    if (existing) return setError(`You have already chosen ${existing.track ?? existing.topic}. Choose a different stream.`);
    setLoading(true);
    setError('');
    try {
      const subject = topic.trim();
      const format = taskFormatFor(subject, result.bucket, english);
      const d = description.trim() || (english !== subject ? `Part of ${subject}` : '');
      // Record the language the lessons were actually written in. The built-in lessons (AI off, or a
      // lesson the AI could not write) are English, so a mix of languages is recorded as unknown.
      let journey;
      let taughtIn: string | undefined;
      if (aiEnabled()) {
        const out = await generateJourneyAI(fitTrack(english), d, difficulty, format, subject, (n) => setProgress(`Writing lesson ${n} of 10 with the AI teacher...`), language);
        journey = out.journey;
        const total = journey.steps.length;
        taughtIn = out.fallbackLessons === 0 ? language : out.fallbackLessons === total || language === 'English' ? 'English' : undefined;
      } else {
        journey = generateJourney(fitTrack(english), d, difficulty, format, subject);
        taughtIn = 'English';
      }
      const bucket = result.bucket;
      const local = { ...journey, topic: track, ownerEmail: currentSession() ?? '', bucket, track, certified, taskFormat: format, language: taughtIn };
      // Save to the backend first, so the journey uses the id the server assigns.
      const saved = await createRemoteJourney(local);
      setState((s) => ({ ...s, journeys: [saved, ...s.journeys] }));
      nav(`/journeys/${saved.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? `Could not save the journey. ${err.message}` : 'Could not create the journey. Please try again.');
    } finally {
      setLoading(false);
      setProgress('');
    }
  }

  const BucketIcon = result ? BUCKET_ICON[result.bucket] : Compass;
  // The stream the buttons below would start, and the journey that already uses it, if any.
  const chosenAngle = result?.angles.find((a) => a.title === choice);
  const pickedTrack = result?.bucket === 'subject' ? chosenAngle?.label ?? choice : topic.trim();
  const taken = result ? enrolledIn(journeys, pickedTrack) ?? enrolledIn(journeys, result.bucket === 'subject' ? choice : '') : undefined;
  const errorBox = error && (
    <p className="notice-danger page-enter" role="alert"><AlertCircle size={16} className="mt-0.5 shrink-0" />{error}</p>
  );

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="New learning journey"
        icon={Sparkles}
        title={<>What will you <span className="text-gradient">master</span> next?</>}
        description="Practical skills and tracks earn certificates. Physical objects are taught as knowledge tracks."
        actions={<Steps at={loading ? 2 : result ? 1 : 0} />}
      />

      {!result && (
        <form onSubmit={check} className="rise rise-1 rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-7">
          <div className="flex items-baseline justify-between gap-3">
            <label htmlFor="topic" className="font-display text-base font-semibold text-fg">Topic</label>
            <span className="text-xs text-fg-subtle">Step 1 of 3</span>
          </div>
          <p className="mt-0.5 text-sm text-fg-muted">Type anything you want to learn, from a skill to a subject or a device.</p>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <div className="group relative min-w-0 flex-1">
              <BookOpen size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-accent/70 transition group-focus-within:text-accent" />
              <input
                ref={topicInput}
                id="topic"
                autoFocus
                className="input h-11 !border-accent/25 !py-0 !pl-10 !pr-12 text-[0.94rem] placeholder:text-[0.875rem] focus:!border-accent"
                placeholder="e.g. Python, Artificial Intelligence, Laptop"
                value={topic}
                maxLength={TOPIC_MAX}
                onChange={(e) => setTopic(e.target.value)}
              />
              <div className="absolute right-1.5 top-1/2 -translate-y-1/2">
                <VoiceButton value={topic} onChange={(t) => setTopic(t.slice(0, TOPIC_MAX))} stop={checking} disabled={checking} label="Speak your topic" compact />
              </div>
            </div>
            <button type="submit" className="btn group h-11 shrink-0 !py-0 sm:px-5" disabled={checking}>
              {checking ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
              {checking ? 'Checking topic...' : 'Check topic'}
              {!checking && <ArrowRight size={16} className="transition group-hover:translate-x-0.5" />}
            </button>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-fg-subtle">Try:</span>
            {EXAMPLES.map((t) => (
              <button key={t} type="button" onClick={() => setTopic(t)} className="chip transition hover:border-accent/40 hover:bg-accent/[0.06] hover:text-accent">{t}</button>
            ))}
          </div>
          {error && <div className="mt-4">{errorBox}</div>}
        </form>
      )}

      {!result && (
        <section className="rise rise-2 space-y-4" aria-labelledby="explore-heading">
          <div>
            <h2 id="explore-heading" className="section-title">Explore what you can learn</h2>
            <p className="mt-0.5 text-sm text-fg-muted">Pick a category to fill in the topic, then check it or make it more specific.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {CATEGORIES.map(({ title, text, icon: Icon, tone }) => {
              const on = topic.trim() === title;
              return (
                <button
                  key={title}
                  type="button"
                  aria-pressed={on}
                  onClick={() => pickCategory(title)}
                  className={`group flex h-full items-start gap-3.5 rounded-xl border bg-surface p-4 text-left shadow-card transition duration-150 hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-lift focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent/20 ${on ? 'border-accent ring-1 ring-accent/30' : 'border-line'}`}
                >
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${tone}`}>
                    <Icon size={19} strokeWidth={1.9} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-display text-[0.94rem] font-semibold text-fg">{title}</span>
                      {on ? <Check size={16} className="shrink-0 text-accent" /> : <ArrowRight size={15} className="shrink-0 text-fg-subtle opacity-0 transition group-hover:translate-x-0.5 group-hover:text-accent group-hover:opacity-100" />}
                    </span>
                    <span className="mt-1 block text-[0.8125rem] leading-snug text-fg-muted">{text}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {result && (
        <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <section className="card page-enter space-y-6 !p-6 sm:!p-8">
            <div className="flex items-start gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-accent text-on-accent shadow-glow">
                <BucketIcon size={24} />
              </span>
              <div className="min-w-0">
                <div className="chip-accent">{BUCKET_TITLE[result.bucket]}</div>
                <h2 className="display mt-2 text-3xl">{topic.trim()}</h2>
                <p className="mt-2 text-sm leading-relaxed text-fg-muted">{result.note}</p>
              </div>
            </div>

            {result.bucket === 'subject' && (
              <fieldset className="space-y-3">
                <legend className="field-label">Choose a practical track · each earns its own certificate</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {result.angles.map((a) => {
                    const on = choice === a.title;
                    const chosen = enrolledIn(journeys, a.label) ?? enrolledIn(journeys, a.title);
                    return (
                      <label key={a.title} title={chosen ? 'Already chosen' : undefined} className={`flex items-center gap-3 rounded-2xl border p-4 transition ${chosen ? 'cursor-not-allowed border-line opacity-50' : on ? 'cursor-pointer border-accent bg-accent/10 shadow-glow' : 'cursor-pointer border-line hover:border-accent/40 hover:bg-surface-2/60'}`}>
                        <input type="radio" name="track" className="sr-only" checked={on && !chosen} disabled={!!chosen} onChange={() => setChoice(a.title)} />
                        <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition ${on ? 'border-accent bg-accent' : 'border-line'}`}>
                          {on && <Check size={11} strokeWidth={4} className="text-on-accent" />}
                        </span>
                        <span className="min-w-0 flex-1 text-sm font-semibold text-fg">{a.label}</span>
                        {chosen && <span className="chip shrink-0 !text-[10px]">Already chosen</span>}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            )}

            {taken && !loading && <AlreadyChosen journey={taken} />}
            {errorBox}

            {loading && (
              <div className="panel page-enter flex items-center gap-4" role="status">
                <span className="relative flex h-10 w-10 items-center justify-center">
                  <span className="pulse-ring absolute inset-0 rounded-full bg-accent/40" />
                  <Sparkles size={18} className="relative text-accent" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-fg">{progress || 'Forging your journey...'}</div>
                  <div className="skeleton mt-2 h-1.5 w-full" />
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-3 border-t border-line/60 pt-6">
              {result.bucket === 'skill' && (
                <>
                  <button className="btn !py-3" disabled={loading || !!taken} onClick={() => create(topic.trim(), true)}>
                    <Award size={16} />Start certified journey
                  </button>
                  <button className="btn-secondary !py-3" disabled={loading || !!taken} onClick={() => create(topic.trim(), false)}>Knowledge track (no certificate)</button>
                </>
              )}
              {result.bucket === 'subject' && (
                <>
                  <button className="btn !py-3" disabled={loading || !choice || !!taken} onClick={() => chosenAngle && create(chosenAngle, true)}>
                    <Award size={16} />Start certified track
                  </button>
                  <button className="btn-secondary !py-3" disabled={loading || !choice || !!taken} onClick={() => chosenAngle && create(chosenAngle, false)}>Knowledge track (no certificate)</button>
                </>
              )}
              {result.bucket === 'object' && (
                <button className="btn !py-3" disabled={loading || !!taken} onClick={() => create(topic.trim(), false)}>
                  <BookOpen size={16} />Start knowledge track (no certificate)
                </button>
              )}
              <button className="btn-ghost" disabled={loading} onClick={() => { setResult(null); setChoice(''); }}>
                <ArrowLeft size={16} />Change topic
              </button>
            </div>
          </section>

          <aside className="card page-enter space-y-6 !p-6 sm:!p-8">
            <div>
              <span className="field-label">Difficulty</span>
              <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Difficulty">
                {LEVELS.map((l, i) => {
                  const on = difficulty === l.value;
                  return (
                    <button
                      key={l.value}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => setDifficulty(l.value)}
                      className={`rounded-2xl border p-3 text-left transition ${on ? 'border-accent bg-accent/10 shadow-glow' : 'border-line hover:border-accent/40'}`}
                    >
                      <span className="flex gap-0.5" aria-hidden="true">
                        {[0, 1, 2].map((k) => <span key={k} className={`h-3 w-1.5 rounded-full ${k <= i ? 'bg-accent' : 'bg-surface-2'}`} />)}
                      </span>
                      <span className="mt-2 block text-sm font-bold text-fg">{l.value}</span>
                      <span className="block text-[11px] text-fg-subtle">{l.hint}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <label htmlFor="course-lang" className="field-label"><Languages size={13} className="mr-1 inline" />Course language</label>
              <select id="course-lang" className="input" value={aiEnabled() ? language : 'English'} disabled={!aiEnabled() || loading} onChange={(e) => setLanguage(e.target.value)} aria-describedby="course-lang-hint">
                {COURSE_LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
              <span id="course-lang-hint" className="mt-1 block text-[11px] text-fg-subtle">
                {aiEnabled() ? 'The lessons are written in this language. It is shown on your certificate.' : 'Lessons are in English while the AI teacher is off.'}
              </span>
            </div>
            <div>
              <label htmlFor="desc" className="field-label">Focus (optional)</label>
              <textarea id="desc" className="input min-h-28" placeholder="What do you want to focus on?" value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <p className="notice-accent !text-xs">
              <Sparkles size={14} className="mt-0.5 shrink-0" />
              {aiEnabled() ? 'The AI teacher writes the lessons and marks your tasks.' : 'AI is not set up on the server, so lessons use the built-in outline and tasks cannot be marked.'}
            </p>
          </aside>
        </div>
      )}
    </div>
  );
}
