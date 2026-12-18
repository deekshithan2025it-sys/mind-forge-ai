import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff } from 'lucide-react';
import { startListening, voiceSupport, type Listener } from '../services/interviewVoice';
import { speechLangFor } from '../services/language';

// Speak a question instead of typing it. Uses the browser's speech recognition in the learner's
// language (Chrome and Edge). Spoken words are added after any text already in the box, and the
// words being spoken are shown as they are heard. Hidden in browsers that cannot listen.

const join = (a: string, b: string) => [a, b].filter(Boolean).join(' ');

export function VoiceButton({
  value,
  onChange,
  stop,
  disabled,
  label = 'Speak your question',
  compact = false,
}: {
  value: string;
  onChange: (text: string) => void;
  // Listening ends when this becomes true (for example when the question is sent).
  stop?: boolean;
  disabled?: boolean;
  // What the button does, read out and shown on hover ("Speak your topic").
  label?: string;
  // A smaller button that fits inside a text box.
  compact?: boolean;
}) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState('');
  const listener = useRef<Listener | null>(null);
  const active = useRef(false);
  const base = useRef('');
  const heard = useRef('');
  const supported = voiceSupport().listening;

  function end() {
    active.current = false;
    listener.current?.stop();
    listener.current = null;
    setListening(false);
  }

  useEffect(() => {
    if (stop) end();
  }, [stop]);

  // Stop the microphone when the chat closes.
  useEffect(() => () => {
    active.current = false;
    listener.current?.stop();
  }, []);

  useEffect(() => {
    if (!error) return;
    const t = window.setTimeout(() => setError(''), 6000);
    return () => window.clearTimeout(t);
  }, [error]);

  if (!supported) return null;

  function start() {
    setError('');
    base.current = value.trim() ? `${value.trimEnd()} ` : '';
    heard.current = '';
    active.current = true;
    const l = startListening({
      lang: speechLangFor(),
      onInterim: (text) => {
        if (active.current) onChange(base.current + join(heard.current, text));
      },
      onFinal: (text) => {
        if (!active.current) return;
        heard.current = join(heard.current, text);
        onChange(base.current + heard.current);
      },
      onError: (message) => {
        setError(message.replace('answer by voice', 'ask by voice').replace('your answer', 'your question'));
        end();
      },
    });
    if (!l) {
      active.current = false;
      return;
    }
    listener.current = l;
    setListening(true);
  }

  return (
    <span className="relative shrink-0">
      <button
        type="button"
        className={`${listening ? 'btn-ember !px-4 animate-pulse' : 'btn-ghost !px-3'}${compact ? ' !h-8 !py-0 !px-2.5' : ''}`}
        aria-label={listening ? 'Stop voice input' : label}
        aria-pressed={listening}
        title={listening ? 'Listening... click to stop' : label}
        disabled={disabled && !listening}
        onClick={listening ? end : start}
      >
        {listening ? <MicOff size={16} /> : <Mic size={16} />}
      </button>
      {error && (
        <span role="alert" className="absolute bottom-full right-0 z-10 mb-2 w-64 rounded-xl border border-line bg-surface p-2 text-xs text-ember shadow-lg">
          {error}
        </span>
      )}
    </span>
  );
}
