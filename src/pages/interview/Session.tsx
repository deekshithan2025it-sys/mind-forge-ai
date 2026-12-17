import { readAloudLang } from '../../services/speech';
import { InterviewerStage } from '../../components/interview/InterviewerStage';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, ChevronLeft, ChevronRight, Edit3, Loader2, LogOut, Mic, MicOff, Repeat, Send, Volume2, VolumeX } from 'lucide-react';
import { EmptyState, PageHeader } from '../../components/ui';
import { myInterviews, setPreferences, setState, updateInterview, useAppState } from '../../store';
import { aiMarkingAvailable, categoryText, difficultyText, EVALUATION_LABEL, QUESTION_SECONDS, roleText, submitInterview } from '../../services/interview';
import {
  INTERVIEWER_NAME,
  questionLine,
  reactionFor,
  sayLineInLanguage,
  startListening,
  stopSpeaking,
  voiceSupport,
  type Listener,
} from '../../services/interviewVoice';
import { CountdownTimer } from '../../components/interview/CountdownTimer';
import { ProgressBar } from '../../components/interview/ProgressBar';
import { QuestionCard } from '../../components/interview/QuestionCard';
import type { InterviewAnswer, InterviewRecord } from '../../types';

export function InterviewSession() {
  const state = useAppState();
  const record = myInterviews(state).find((r) => !r.completedAt);
  if (!record) {
    return (
      <EmptyState icon={Mic} title="No interview is in progress" text="Set one up to step into the interview room." action={<Link className="btn" to="/interview">Set up an interview</Link>} />
    );
  }
  // Keyed by id so a new interview starts with fresh state.
  return <SessionView key={record.id} record={record} />;
}

// Position and answers live in the saved record, so a page refresh resumes where the student was.
function SessionView({ record }: { record: InterviewRecord }) {
  const nav = useNavigate();
  const { preferences } = useAppState();
  const submittingRef = useRef(false); // blocks a second submit before React re-renders
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Voice state. The token changes whenever the question changes, so speech or recognition
  // from an earlier question cannot write into a later one.
  const listenerRef = useRef<Listener | null>(null);
  const tokenRef = useRef(0);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [lines, setLines] = useState<string[]>([]);
  const [speaking, setSpeaking] = useState(false);
  const [voiceNote, setVoiceNote] = useState('');
  const support = voiceSupport();
  const voiceOn = preferences.interviewVoice;
  // The interviewer speaks and listens in the language chosen in Settings (an English accent for English).
  const accent = readAloudLang(preferences.readAloudAccent);

  const total = record.questions.length;
  const index = Math.min(record.progress?.index ?? 0, total - 1);
  const reviewing = record.progress?.reviewing ?? false;
  const question = record.questions[index];
  const answer = record.answers[index];
  const answeredCount = record.answers.filter((a) => a.text.trim()).length;

  function patchAnswer(i: number, patch: Partial<InterviewAnswer>) {
    updateInterview(record.id, (r) => ({ ...r, answers: r.answers.map((a, k) => (k === i ? { ...a, ...patch } : a)) }));
  }

  function goTo(next: number, review: boolean) {
    updateInterview(record.id, (r) => ({ ...r, progress: { index: next, reviewing: review } }));
  }

  // ---- Voice helpers ----

  function addLine(text: string) {
    setLines((l) => (l[l.length - 1] === text ? l : [...l, text].slice(-6)));
  }

  function say(text: string, onEnd?: () => void) {
    addLine(text);
    sayLineInLanguage(text, preferences.readAloudAccent, () => {
      setSpeaking(false);
      onEnd?.();
    }, () => setSpeaking(true));
  }

  function stopListening() {
    listenerRef.current?.stop();
    listenerRef.current = null;
    setListening(false);
    setInterim('');
  }

  function startAnswer(i: number) {
    if (!support.listening) {
      setVoiceNote('Voice answers need Chrome or Edge. You can type your answer instead.');
      return;
    }
    stopListening();
    const token = tokenRef.current;
    setVoiceNote('');
    listenerRef.current = startListening({
      lang: accent,
      onInterim: (text) => {
        if (token === tokenRef.current) setInterim(text);
      },
      onFinal: (text) => {
        if (token !== tokenRef.current || !text) return;
        // Add recognised speech to the end of the answer. Anything already typed is kept.
        updateInterview(record.id, (r) => ({
          ...r,
          answers: r.answers.map((a, k) => {
            if (k !== i) return a;
            const joined = a.text.trim() ? `${a.text.trimEnd()} ${text}` : text;
            return { ...a, text: joined, timedOut: false };
          }),
        }));
        setInterim('');
      },
      onError: (message) => {
        if (token !== tokenRef.current) return;
        setVoiceNote(message);
        stopListening();
      },
    });
    setListening(listenerRef.current !== null);
  }

  // Reads each question aloud when it opens, then starts listening for the answer.
  useEffect(() => {
    if (reviewing) return;
    const token = ++tokenRef.current;
    stopListening();
    const line = questionLine(index + 1, question.text);
    addLine(line);
    if (!voiceOn || !support.speech) return;
    sayLineInLanguage(line, preferences.readAloudAccent, () => {
      setSpeaking(false);
      if (token === tokenRef.current && support.listening) startAnswer(index);
    }, () => setSpeaking(true));
    return () => {
      tokenRef.current++; // any later callback from this question is now stale
    };
    // Re-runs only when the question, review state or voice setting changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, reviewing, voiceOn]);

  // Stop listening and speech when the page closes.
  useEffect(
    () => () => {
      tokenRef.current++;
      listenerRef.current?.stop();
      stopSpeaking();
    },
    [],
  );

  // Used by the Next button and by the timer. A timeout also marks the answer.
  // The interviewer reacts to the answer before the next question is read.
  function moveOn(timedOut: boolean) {
    if (timedOut) patchAnswer(index, { timedOut: true });
    stopListening();
    if (voiceOn && support.speech) say(reactionFor(answer.text, timedOut));
    if (index < total - 1) goTo(index + 1, false);
    else goTo(index, true);
  }

  function toggleVoice() {
    if (voiceOn) {
      stopSpeaking();
      stopListening();
    }
    setPreferences({ interviewVoice: !voiceOn });
  }

  async function submit() {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setError('');
    stopListening();
    try {
      const { answers, overall, evaluator } = await submitInterview(record);
      updateInterview(record.id, (r) =>
        r.completedAt
          ? r
          : {
              ...r,
              answers: r.answers.map((a, i) => ({ ...a, evaluation: answers[i]?.evaluation })),
              overall,
              evaluator,
              completedAt: new Date().toISOString(),
            },
      );
      nav(`/interview/report/${record.id}`);
    } catch {
      setError('Your answers could not be evaluated. They are saved, so please try again.');
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  if (reviewing) {
    return (
      <div className="space-y-8">
        <PageHeader
          eyebrow="Review before submitting"
          icon={CheckCircle2}
          title="Review your answers"
          description="You can edit any answer before you submit. Submitting ends the interview and cannot be undone."
        />

        <div className="card !p-5"><ProgressBar value={answeredCount} max={total} label="Questions answered" /></div>

        <ol className="space-y-3">
          {record.questions.map((q, i) => {
            const has = Boolean(record.answers[i].text.trim());
            return (
              <li key={q.id} className="card flex gap-4 !p-5">
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-display font-semibold ${has ? 'bg-accent/15 text-accent' : 'bg-surface-2 text-fg-subtle'}`}>
                  {has ? <CheckCircle2 size={18} /> : i + 1}
                </span>
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-semibold text-fg"><span className="text-xs font-bold uppercase tracking-wider text-fg-subtle">Q{i + 1} · </span>{q.text}</p>
                    <button className="btn-ghost shrink-0 !py-1.5" disabled={submitting} onClick={() => goTo(i, false)}><Edit3 size={14} />Edit</button>
                  </div>
                  <p data-no-translate={has ? true : undefined} className={`line-clamp-3 whitespace-pre-wrap rounded-xl p-3 text-sm ${has ? 'bg-surface-2/50 text-fg-muted' : 'border border-dashed border-line text-fg-subtle'}`}>{record.answers[i].text.trim() || 'No answer yet.'}</p>
                </div>
              </li>
            );
          })}
        </ol>

        {answeredCount === 0 && <p className="notice-warning">Answer at least one question before you submit.</p>}
        {error && <p className="notice-danger" role="alert">{error}</p>}

        <div className="sticky bottom-24 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line/70 bg-surface/90 p-4 shadow-card backdrop-blur-xl lg:bottom-4">
          <button className="btn-ghost" disabled={submitting} onClick={() => goTo(total - 1, false)}>
            <ChevronLeft size={16} />Back to questions
          </button>
          <div className="flex flex-col items-end gap-1">
            <button className="btn-ember !px-6 !py-3" disabled={submitting || answeredCount === 0} onClick={submit}>
              {submitting ? <><Loader2 size={16} className="animate-spin" />Evaluating answers...</> : <><Send size={16} />Submit interview</>}
            </button>
            {submitting && <p className="text-xs text-fg-subtle">{EVALUATION_LABEL}. Please wait, do not close this page.</p>}
          </div>
        </div>
        {submitting && (
          <p className="text-xs text-fg-subtle">
            {aiMarkingAvailable() ? 'The AI is marking your answers.' : `${EVALUATION_LABEL}.`} Please wait, do not close this page.
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Session bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/interview" className="btn-ghost"><LogOut size={16} className="rotate-180" />Save and exit</Link>
        <div className="hidden min-w-0 flex-1 truncate text-center text-sm text-fg-subtle md:block">
          {categoryText(record.config)} · {difficultyText(record.config)} level · {roleText(record.config) ?? 'No job role'}
        </div>
        {/* Keyed by question so each question starts its own countdown. */}
        <CountdownTimer key={index} seconds={QUESTION_SECONDS} onExpire={() => moveOn(true)} />
      </div>

      {record.config.notes && record.config.notes.length > 0 && (
        <div className="notice-warning flex-col !gap-1" role="status">
          <div className="font-semibold">Fallback questions are being used</div>
          <ul className="list-disc space-y-1 pl-5">
            {record.config.notes.map((n) => <li key={n}>{n}</li>)}
          </ul>
        </div>
      )}

      {/* Question progress */}
      <div className="flex items-center gap-1.5" aria-label={`Question ${index + 1} of ${total}`}>
        {record.questions.map((q, i) => (
          <span
            key={q.id}
            className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ${i < index ? 'bg-accent' : i === index ? 'bg-accent' : record.answers[i].text.trim() ? 'bg-accent/40' : 'bg-surface-2'}`}
          />
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        {/* Interviewer: reads questions aloud, listens to answers and reacts to them. */}
        <section className="space-y-4" aria-label="Interviewer">
          <InterviewerStage name={INTERVIEWER_NAME} current={index + 1} total={total} speaking={speaking} />

          <div className="card space-y-3 !p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm">
                <span className={`h-2 w-2 rounded-full ${speaking ? 'animate-pulse bg-accent' : listening ? 'animate-pulse bg-accent' : 'bg-fg-subtle'}`} />
                <span className="font-semibold text-fg">{speaking ? `${INTERVIEWER_NAME} is speaking` : listening ? 'Listening to you' : 'Waiting'}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={voiceOn ? 'btn-secondary !py-2' : 'btn-ghost !py-2'} aria-pressed={voiceOn} onClick={toggleVoice} disabled={!support.speech}>
                  {voiceOn ? <Volume2 size={15} /> : <VolumeX size={15} />}Voice {voiceOn ? 'on' : 'off'}
                </button>
                <button type="button" className="btn-ghost !py-2" disabled={!voiceOn || !support.speech} onClick={() => say(questionLine(index + 1, question.text))}>
                  <Repeat size={15} />Repeat question
                </button>
              </div>
            </div>

            <div className="max-h-44 space-y-2 overflow-y-auto rounded-2xl bg-canvas/50 p-3" aria-live="polite">
              {lines.map((line, i) => (
                <p key={`${i}-${line}`} className="page-enter text-sm leading-relaxed text-fg-muted">
                  <span className="font-semibold text-accent">{INTERVIEWER_NAME}: </span>{line}
                </p>
              ))}
            </div>

            {!support.speech && <p className="text-xs text-warning">This browser cannot read questions aloud. The questions are shown on screen.</p>}
            {voiceNote && <p className="text-xs text-warning" role="status">{voiceNote}</p>}
          </div>
        </section>

        {/* Question and answer */}
        <section className="space-y-4">
          <QuestionCard question={question} number={index + 1} total={total} />

          <div className={`card space-y-4 !p-5 transition ${listening ? '!border-accent/60 shadow-glow' : ''}`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label htmlFor="interview-answer" className="field-label !mb-0">Your answer</label>
              <span className="text-[11px] text-fg-subtle">{answer.text.trim() ? `${answer.text.trim().split(/\s+/).length} words` : ''}</span>
            </div>

            {/* Microphone control */}
            <div className="flex items-center gap-4 rounded-2xl bg-surface-2/50 p-3">
              <button
                type="button"
                onClick={() => (listening ? stopListening() : startAnswer(index))}
                aria-pressed={listening}
                aria-label={listening ? 'Stop listening' : 'Answer by voice'}
                className={`relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full transition duration-300 ${listening ? 'bg-accent text-on-accent shadow-glow' : 'bg-surface text-accent ring-1 ring-line hover:ring-accent/60'}`}
              >
                {listening && <span className="pulse-ring absolute inset-0 rounded-full bg-accent/50" aria-hidden="true" />}
                {listening ? <MicOff size={22} className="relative" /> : <Mic size={22} />}
              </button>
              <div className="min-w-0 flex-1">
                {listening ? (
                  <>
                    <div className="flex h-6 items-end gap-1" aria-hidden="true">
                      {Array.from({ length: 18 }, (_, k) => (
                        <span key={k} className="wave-bar w-1 rounded-full bg-accent" style={{ height: `${30 + ((k * 37) % 70)}%`, animationDelay: `${(k % 6) * 110}ms` }} />
                      ))}
                    </div>
                    <p className="mt-1 truncate text-xs text-accent" role="status">
                      Listening... {interim && <span className="italic text-fg-muted">"{interim}"</span>}
                    </p>
                  </>
                ) : (
                  <>
                    <div className="text-sm font-semibold text-fg">Answer by voice</div>
                    <div className="text-xs text-fg-subtle">Or type below. Spoken words are added to your answer.</div>
                  </>
                )}
              </div>
            </div>

            <textarea
              id="interview-answer"
              className="input min-h-52 leading-relaxed"
              placeholder="Answer in your own words, or use Answer by voice. Give a clear point, a reason and an example."
              value={answer.text}
              onChange={(e) => patchAnswer(index, { text: e.target.value, timedOut: false })}
            />
            {answer.timedOut && <p className="notice-warning !text-xs">Time ran out, so this answer was saved as it stands. You can still edit it.</p>}
            <p className="text-[11px] text-fg-subtle">Your answers are saved as you type. The timer restarts when you open a question, including after a refresh.</p>
          </div>

          <div className="flex flex-wrap justify-between gap-3">
            <button className="btn-ghost" disabled={index === 0} onClick={() => goTo(index - 1, false)}>
              <ChevronLeft size={16} />Previous question
            </button>
            <button className="btn group !px-6" onClick={() => moveOn(false)}>
              {index < total - 1 ? 'Next question' : 'Review answers'}<ChevronRight size={16} className="transition group-hover:translate-x-0.5" />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
