import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import { RotateCcw, Send, Square } from 'lucide-react';
import { Markdown } from './Markdown';
import { CopyButton } from './CopyButton';
import { SourceList } from './SourceList';
import { VoiceButton } from './VoiceButton';
import { currentSession } from '../store';
import { AI_BUSY_MESSAGE, askWithSources, retrievalQuery, type Retrieval } from '../services/rag';
import type { LlmMessage } from '../services/llm';
import type { ChatMessage } from '../types';

// A conversation with an AI assistant that answers from retrieved course material (RAG), in the
// learner's language, streaming its answers and remembering the conversation. Used by Ask Nova and
// the interview coach. The conversation is kept in this browser for the signed-in learner.

const KEEP_MESSAGES = 60;
const HISTORY_MESSAGES = 20;
const HISTORY_CHARS = 20000;

function storageKey(chatKey: string): string {
  return `mindforge-chat-${chatKey}-${currentSession() ?? 'guest'}`;
}

function load(chatKey: string): ChatMessage[] {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey(chatKey)) ?? '[]');
    return Array.isArray(saved) ? (saved as ChatMessage[]) : [];
  } catch {
    return [];
  }
}

function save(chatKey: string, messages: ChatMessage[]): void {
  try {
    localStorage.setItem(storageKey(chatKey), JSON.stringify(messages.slice(-KEEP_MESSAGES)));
  } catch {
    // Storage full: the conversation still works for this visit.
  }
}

function history(messages: ChatMessage[]): LlmMessage[] {
  const picked: LlmMessage[] = [];
  let chars = 0;
  for (const m of messages.slice(-HISTORY_MESSAGES).reverse()) {
    chars += m.text.length;
    if (chars > HISTORY_CHARS && picked.length > 0) break;
    picked.unshift({ role: m.role === 'user' ? 'user' : 'assistant', content: m.text.slice(0, 8000) });
  }
  while (picked.length > 0 && picked[0].role === 'assistant') picked.shift();
  return picked;
}

export function AiChat({
  chatKey,
  system,
  retrieval,
  welcome,
  suggestions = [],
  placeholder = 'Ask a question... (Enter to send, Shift+Enter for a new line)',
  header,
  maxHeight = 'max-h-[34rem]',
}: {
  chatKey: string;
  // What the assistant is and the context of this page.
  system: string;
  retrieval: Retrieval;
  welcome: string;
  suggestions?: string[];
  placeholder?: string;
  header?: ReactNode;
  maxHeight?: string;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>(() => load(chatKey));
  const [question, setQuestion] = useState('');
  const [streaming, setStreaming] = useState<string | null>(null);
  const stopRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => setMessages(load(chatKey)), [chatKey]);
  useEffect(() => endRef.current?.scrollIntoView({ block: 'nearest' }), [messages.length, streaming]);
  useEffect(() => () => stopRef.current?.abort(), []);

  function update(next: ChatMessage[]) {
    setMessages(next);
    save(chatKey, next);
  }

  async function send(text: string) {
    text = text.trim();
    if (!text || streaming !== null) return;
    const before = messages;
    const withQuestion = [...before, { role: 'user' as const, text }];
    update(withQuestion);
    setQuestion('');
    setStreaming('');
    const controller = new AbortController();
    stopRef.current = controller;
    let answer: ChatMessage;
    try {
      const reply = await askWithSources({
        system,
        question: text,
        history: history(before),
        retrieval,
        query: retrievalQuery(text, before),
        maxTokens: 2500,
        onText: setStreaming,
        signal: controller.signal,
      });
      answer = { role: 'ai', text: reply.text.slice(0, 20000) || AI_BUSY_MESSAGE, ...(reply.sources.length ? { sources: reply.sources } : {}) };
    } catch {
      answer = { role: 'ai', text: controller.signal.aborted ? '' : AI_BUSY_MESSAGE };
    } finally {
      stopRef.current = null;
      setStreaming(null);
    }
    if (answer.text) update([...withQuestion, answer]);
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void send(question);
  }

  function onKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void send(question);
    }
  }

  return (
    <div className="space-y-4">
      {header}
      <div className={`${maxHeight} space-y-4 overflow-y-auto rounded-2xl bg-canvas/40 p-4`}>
        {messages.length === 0 && streaming === null && (
          <div className="space-y-3 py-4 text-center">
            <p className="text-sm text-fg-subtle">{welcome}</p>
            {suggestions.length > 0 && (
              <div className="flex flex-wrap justify-center gap-2">
                {suggestions.map((s) => (
                  <button key={s} type="button" className="chip hover:border-accent/50" onClick={() => void send(s)}>
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        {messages.map((m, i) =>
          m.role === 'user' ? (
            <div key={i} data-no-translate className="page-enter ml-auto w-fit max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-accent px-4 py-3 text-sm text-on-accent">
              {m.text}
            </div>
          ) : (
            <div key={i} className="page-enter group max-w-[92%] rounded-2xl rounded-bl-md border border-line/70 bg-surface px-4 py-3 text-fg-muted">
              <div data-no-translate><Markdown text={m.text} /></div>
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
              <div className="flex items-center gap-1.5" role="status" aria-label="Thinking">
                {[0, 1, 2].map((k) => <span key={k} className="h-2 w-2 animate-bounce rounded-full bg-accent" style={{ animationDelay: `${k * 150}ms` }} />)}
              </div>
            )}
          </div>
        )}
        <div ref={endRef} />
      </div>
      <form onSubmit={onSubmit} className="flex items-end gap-2">
        <textarea
          className="input max-h-40 min-h-[2.75rem] resize-none"
          rows={Math.min(6, Math.max(1, question.split('\n').length))}
          placeholder={placeholder}
          aria-label="Message"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={onKey}
          maxLength={8000}
        />
        <VoiceButton value={question} onChange={setQuestion} stop={streaming !== null} />
        {streaming !== null ? (
          <button className="btn-ember !px-4" type="button" aria-label="Stop" title="Stop" onClick={() => stopRef.current?.abort()}>
            <Square size={16} className="fill-current" />
          </button>
        ) : (
          <button className="btn !px-4" type="submit" aria-label="Send" disabled={!question.trim()}>
            <Send size={16} />
          </button>
        )}
        {messages.length > 0 && streaming === null && (
          <button className="btn-ghost !px-3" type="button" title="Start a new conversation" aria-label="New conversation" onClick={() => update([])}>
            <RotateCcw size={16} />
          </button>
        )}
      </form>
    </div>
  );
}
