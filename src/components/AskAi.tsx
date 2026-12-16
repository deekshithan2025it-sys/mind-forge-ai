import { useEffect, useRef, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { Markdown } from './Markdown';
import { SourceList } from './SourceList';
import { AI_BUSY_MESSAGE, askWithSources, type Retrieval } from '../services/rag';
import { aiEnabled } from '../services/llm';
import type { SourceRef } from '../types';

// A button that asks the AI one question (for example "explain this MCQ answer") and shows the
// streamed answer with its sources, grounded in retrieved course material and in the learner's language.
export function AskAi({
  label,
  system,
  question,
  retrieval,
  query,
  maxTokens = 1200,
  className = '',
}: {
  label: string;
  system: string;
  // Built when the button is pressed, so it uses the latest state.
  question: () => string;
  retrieval: Retrieval;
  query?: () => string;
  maxTokens?: number;
  className?: string;
}) {
  const [text, setText] = useState<string | null>(null);
  const [sources, setSources] = useState<SourceRef[]>([]);
  const [busy, setBusy] = useState(false);
  const stopRef = useRef<AbortController | null>(null);
  useEffect(() => () => stopRef.current?.abort(), []);

  if (!aiEnabled()) return null;

  async function ask() {
    const controller = new AbortController();
    stopRef.current = controller;
    setBusy(true);
    setText('');
    setSources([]);
    try {
      const reply = await askWithSources({
        system,
        question: question(),
        query: query?.(),
        retrieval,
        maxTokens,
        onText: setText,
        signal: controller.signal,
      });
      setText(reply.text || AI_BUSY_MESSAGE);
      setSources(reply.sources);
    } catch {
      if (!controller.signal.aborted) setText(AI_BUSY_MESSAGE);
    } finally {
      stopRef.current = null;
      setBusy(false);
    }
  }

  function close() {
    stopRef.current?.abort();
    setText(null);
  }

  return (
    <div className={className}>
      {text === null ? (
        <button type="button" className="btn-ghost !py-1.5 text-xs" onClick={() => void ask()}>
          <Sparkles size={14} className="text-accent" />{label}
        </button>
      ) : (
        <div className="relative rounded-2xl border border-accent/30 bg-accent/[0.05] p-4 pr-10 text-sm text-fg-muted" aria-live="polite">
          <button type="button" className="absolute right-2 top-2 rounded-lg p-1 text-fg-subtle hover:text-fg" aria-label="Close" title="Close" onClick={close}>
            <X size={16} />
          </button>
          <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-accent"><Sparkles size={13} />{label}</p>
          {text ? (
            <div data-no-translate><Markdown text={text} /></div>
          ) : (
            <div className="flex items-center gap-1.5" role="status" aria-label="Thinking">
              {[0, 1, 2].map((k) => <span key={k} className="h-2 w-2 animate-bounce rounded-full bg-accent" style={{ animationDelay: `${k * 150}ms` }} />)}
            </div>
          )}
          {!busy && <SourceList sources={sources} />}
        </div>
      )}
    </div>
  );
}
