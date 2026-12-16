import { InterviewerStage } from '../../components/interview/InterviewerStage';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Loader2, Mic, MicOff, Repeat, Volume2, VolumeX } from 'lucide-react';
import { myInterviews, setPreferences, setState, updateInterview, useAppState } from '../../store';
import { aiMarkingAvailable, categoryText, difficultyText, EVALUATION_LABEL, QUESTION_SECONDS, roleText, submitInterview } from '../../services/interview';
import {
  INTERVIEWER_NAME,
  questionLine,
  reactionFor,
  sayLine,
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
      <div className="card space-y-3">
        <p className="text-fg">No interview is in progress.</p>
        <Link className="btn" to="/interview">Set up an interview</Link>
      </div>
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
  const accent = preferences.readAloudAccent;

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
    sayLine(text, accent, () => {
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
    sayLine(line, accent, () => {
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
      <div className="space-y-6">
        <header>
          <p className="text-sm text-accent">Review before submitting</p>
          <h1 className="text-3xl font-bold tracking-tight text-fg">Review your answers</h1>
          <p className="mt-1 text-fg-muted">You can edit any answer before you submit. Submitting ends the interview and cannot be undone.</p>
        </header>

        <ProgressBar value={answeredCount} max={total} label="Questions answered" />

        <div className="space-y-3">
          {record.questions.map((q, i) => (
            <div key={q.id} className="card !p-4 space-y-2">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-accent">Question {i + 1} of {total}</span>
                <button className="btn-ghost" disabled={submitting} onClick={() => goTo(i, false)}>Edit</button>
              </div>
              <p className="font-medium text-fg">{q.text}</p>
              <p className="line-clamp-3 whitespace-pre-wrap text-sm text-fg-muted">{record.answers[i].text.trim() || 'No answer yet.'}</p>
            </div>
          ))}
        </div>

        {answeredCount === 0 && <p className="text-sm text-fg-subtle">Answer at least one question before you submit.</p>}
        {error && <p className="text-sm text-danger" role="alert">{error}</p>}

        <div className="flex flex-wrap gap-3">
          <button className="btn-ghost" disabled={submitting} onClick={() => goTo(total - 1, false)}>
            <ChevronLeft size={16} />Back to questions
          </button>
          <button className="btn" disabled={submitting || answeredCount === 0} onClick={submit}>
            {submitting ? <><Loader2 size={16} className="animate-spin" />Evaluating answers...</> : 'Submit interview'}
          </button>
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/interview" className="btn-ghost"><ChevronLeft size={16} />Save and exit</Link>
        {/* Keyed by question so each question starts its own countdown. */}
        <CountdownTimer key={index} seconds={QUESTION_SECONDS} onExpire={() => moveOn(true)} />
      </div>

      <div className="space-y-2">
        <p className="text-sm text-fg-muted">
          {categoryText(record.config)} · {difficultyText(record.config)} level · {roleText(record.config) ?? 'No job role'}
        </p>
        {record.config.notes && record.config.notes.length > 0 && (
          <div className="space-y-1 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm text-warning" role="status">
            <div className="font-medium">Fallback questions are being used</div>
            <ul className="list-disc space-y-1 pl-5">
              {record.config.notes.map((n) => <li key={n}>{n}</li>)}
            </ul>
          </div>
        )}
      </div>

      {/* Interviewer: reads questions aloud, listens to answers and reacts to them. */}
      <section className="card space-y-4" aria-label="Interviewer">
        <InterviewerStage name={INTERVIEWER_NAME} current={index + 1} total={total} speaking={speaking} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div>
              <div className="font-medium text-fg">{INTERVIEWER_NAME}</div>
              <div className="text-xs text-fg-muted">Your interviewer</div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-ghost" aria-pressed={voiceOn} onClick={toggleVoice} disabled={!support.speech}>
              {voiceOn ? <Volume2 size={16} /> : <VolumeX size={16} />}Voice {voiceOn ? 'on' : 'off'}
            </button>
            <button type="button" className="btn-ghost" disabled={!voiceOn || !support.speech} onClick={() => say(questionLine(index + 1, question.text))}>
              <Repeat size={16} />Repeat question
            </button>
          </div>
        </div>

        <div className="max-h-44 space-y-2 overflow-y-auto rounded-xl bg-surface-2 p-3" aria-live="polite">
          {lines.map((line, i) => (
            <p key={`${i}-${line}`} className="text-sm text-fg-muted">
              <span className="text-accent">{INTERVIEWER_NAME}: </span>{line}
            </p>
          ))}
        </div>

        {!support.speech && <p className="text-xs text-warning">This browser cannot read questions aloud. The questions are shown on screen.</p>}
        {voiceNote && <p className="text-xs text-warning" role="status">{voiceNote}</p>}
      </section>

      <ProgressBar value={index + 1} max={total} label="Interview progress" />
      <QuestionCard question={question} number={index + 1} total={total} />

      <div className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label htmlFor="interview-answer" className="text-sm text-fg-muted">Your answer</label>
          <button type="button" className="btn-ghost" onClick={() => (listening ? stopListening() : startAnswer(index))}>
            {listening ? <><MicOff size={16} />Stop listening</> : <><Mic size={16} />Answer by voice</>}
          </button>
        </div>
        {listening && (
          <p className="text-sm text-accent" role="status">
            Listening... {interim && <span className="italic text-fg-muted">"{interim}"</span>}
          </p>
        )}
        <textarea
          id="interview-answer"
          className="input min-h-48"
          placeholder="Answer in your own words, or use Answer by voice. Give a clear point, a reason and an example."
          value={answer.text}
          onChange={(e) => patchAnswer(index, { text: e.target.value, timedOut: false })}
        />
        {answer.timedOut && <p className="text-xs text-warning">Time ran out, so this answer was saved as it stands. You can still edit it.</p>}
        <p className="text-xs text-fg-subtle">Your answers are saved as you type. The timer restarts when you open a question, including after a refresh.</p>
      </div>

      <div className="flex flex-wrap justify-between gap-3">
        <button className="btn-ghost" disabled={index === 0} onClick={() => goTo(index - 1, false)}>
          <ChevronLeft size={16} />Previous question
        </button>
        <button className="btn" onClick={() => moveOn(false)}>
          {index < total - 1 ? 'Next question' : 'Review answers'}<ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}
