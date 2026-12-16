import { MessageCircle } from 'lucide-react';
import { AiChat } from '../AiChat';

// The interview coach: a chat that helps the learner prepare for interviews and understand their
// results, answering from the interview question bank and the app guide (RAG).
export function InterviewCoach({ chatKey, context, suggestions }: { chatKey: string; context?: string; suggestions: string[] }) {
  const system = `You are Nova, the interview coach in MindForge AI. You help the learner prepare for job interviews and improve after practice interviews.

What you do:
- Explain how to answer interview questions well: structure (for example STAR for behavioural questions), what interviewers look for, and common mistakes.
- When asked, run a short mock exchange: ask one interview question at a time, wait for the learner's answer, then give specific feedback and a follow-up question, as a real interviewer would.
- Explain technical concepts that come up in interviews clearly, with examples, using the question-bank sources and their model answers.
- Remember the conversation, and do not repeat feedback you already gave; build on it.
- Be honest and specific, warm and encouraging. Use Markdown. Never call yourself a professor.
${context ? `\nContext of this page:\n${context}` : ''}`;

  return (
    <section className="card space-y-4 !p-6 sm:!p-8">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent text-on-accent shadow-glow"><MessageCircle size={20} /></span>
        <div>
          <h2 className="section-title">Interview coach</h2>
          <p className="text-xs text-fg-subtle">Ask Nova how to answer, practise follow-up questions, or go through your feedback.</p>
        </div>
      </div>
      <AiChat
        chatKey={chatKey}
        system={system}
        retrieval={{ scopes: ['interview', 'help'], limit: 5 }}
        welcome="I'm Nova, your interview coach. What would you like to work on?"
        suggestions={suggestions}
        maxHeight="max-h-[28rem]"
      />
    </section>
  );
}
