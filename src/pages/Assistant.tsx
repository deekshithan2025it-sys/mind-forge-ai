import { MessageCircle } from 'lucide-react';
import { PageHeader } from '../components/ui';
import { AiChat } from '../components/AiChat';
import { currentAccount, myJourneys, useAppState } from '../store';
import { marksOf } from '../services/marks';
import type { Journey } from '../types';

// Ask Nova: the general AI assistant. It answers questions about any of the learner's journeys,
// the course library, interview preparation and how MindForge AI works, from retrieved sources (RAG).

function journeySummary(journeys: Journey[]): string {
  if (journeys.length === 0) return 'The learner has not started any journey yet.';
  return journeys
    .slice(0, 12)
    .map((j) => {
      const done = j.steps.filter((s) => s.status === 'completed').length;
      const current = j.steps.find((s) => s.status !== 'completed');
      const marks = j.steps.reduce((sum, s) => sum + marksOf(s).total, 0);
      return `- "${j.topic}" (${j.difficulty}${j.closed ? ', closed attempt' : ''}): ${done} of ${j.steps.length} lessons completed, ${marks} lesson marks so far${current ? `; next lesson ${current.number}: "${current.title}"` : ''}`;
    })
    .join('\n');
}

export function Assistant() {
  const state = useAppState();
  const account = currentAccount(state);
  const journeys = myJourneys(state).filter((j) => !j.closed);

  const system = `You are Nova, the AI assistant of MindForge AI, a learning platform with AI-written learning journeys, practical tasks, assessments, certificates and mock interviews. This is the general "Ask Nova" chat, available from the menu (each lesson also has its own Nova conversation).

The learner${account?.name ? `, ${account.name.split(' ')[0]},` : ''} is enrolled in:
${journeySummary(journeys)}

Be as capable and helpful as the best AI assistants:
- Answer what the learner asks: questions about their journeys and lessons, the subjects they study, interview preparation, study planning, and how to use MindForge AI. Reasonable general questions are welcome too.
- Lead with the direct answer, then explain clearly with concrete examples and, where useful, real-world applications. Define technical terms.
- Use Markdown: **bold** for key terms, lists for steps, tables for comparisons, fenced code blocks for code.
- Match the length to the question, and do not repeat an explanation already given in this conversation; build on it instead.
- Remember the conversation: short follow-ups such as "why?" or "give an example" refer to the previous exchange.
- For questions about how MindForge AI works (marks, certificates, uploads, interviews, settings), rely only on the MindForge AI guide sources; if they do not say, say you are not sure rather than guess.
- Be warm, clear and encouraging. Never call yourself a professor.`;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="AI assistant"
        icon={MessageCircle}
        title="Ask Nova"
        description="Ask about any of your journeys, the subjects you are learning, interview preparation or how MindForge AI works. Nova answers from your course material and shows its sources."
      />
      <section className="card !p-6 sm:!p-8">
        <AiChat
          chatKey="assistant"
          system={system}
          retrieval={{ scopes: ['journey', 'course', 'interview', 'help'], limit: 6 }}
          welcome="I'm Nova. Ask me anything about your learning, your journeys or interview preparation."
          suggestions={[
            journeys[0] ? `Summarise what I have learned in ${journeys[0].topic} so far` : 'What can I learn on MindForge AI?',
            'How do I earn a certificate?',
            'How should I prepare for a technical interview?',
          ]}
        />
      </section>
    </div>
  );
}
