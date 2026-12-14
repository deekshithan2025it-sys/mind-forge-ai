import { DIAGRAMS } from './diagrams';
import { askTeacher, llmEnabled, type LlmMessage } from './llm';
import type { ChatMessage, DiagramId, Lesson, Step } from '../types';

// Step assistant. With an API key it answers like an AI teacher using this step's
// material and the conversation so far. Without a key it uses an offline search.
export interface TutorReply {
  text: string;
  diagram?: DiagramId;
}

const DIAGRAM_IDS = Object.keys(DIAGRAMS) as DiagramId[];
const OFFLINE_NOTE =
  'Offline tutor mode: AI is not set up on the server, so these are the closest explanations from this step. Add ANTHROPIC_API_KEY to backend/.env for full AI answers.';

function buildSystemPrompt(topic: string, step: Step): string {
  const l = step.lesson;
  const sections = l.sections.map((s) => `### ${s.heading}\n${s.body}`).join('\n\n');
  const faqs = (l.faqs ?? []).map((f) => `Q: ${f.q}\nA: ${f.a}`).join('\n\n');
  const diagrams = DIAGRAM_IDS.map((id) => `- ${id}: ${DIAGRAMS[id].title}`).join('\n');
  return `You are a patient, expert teacher helping a student learn "${topic}". The student is currently on the step "${step.title}".

Teach the way a skilled human tutor would:
- Answer the student's actual question directly first, then explain why.
- Use simple language, concrete examples and analogies. Define any technical term you use.
- Break complex processes into numbered steps when that helps.
- Stay grounded in this step's material. If the question is about something outside it, say so briefly and connect it back to what this step covers.
- Be honest about uncertainty and never invent facts.
- Use plain text. Do not use markdown headings or bold markers.
- Keep answers focused (roughly 80 to 250 words) unless the student asks for more depth.
- End with one short check question when it helps the student practise.

Step material:
Objective: ${step.objective}
Overview: ${l.overview}

${sections}

Key points: ${l.keyPoints.join(' | ')}
Worked example: ${l.example}
Takeaways: ${l.takeaways.join(' | ')}
${faqs ? `\nCommon questions:\n${faqs}` : ''}

If a diagram would genuinely help the student, add a final line exactly like "DIAGRAM: <id>" using one id from this list. Otherwise add nothing:
${diagrams}`;
}

function cleanMarkdown(text: string): string {
  return text
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/^#+\s*/gm, '')
    .replace(/^\s*[-*]\s+/gm, '• ');
}

export async function replyTo(question: string, step: Step, topic: string, history: ChatMessage[]): Promise<TutorReply> {
  if (!llmEnabled) return offlineReply(question, step.lesson, step.title);

  const messages: LlmMessage[] = [
    ...history.slice(-10).map((m) => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.text }) as LlmMessage),
    { role: 'user', content: question },
  ];
  const raw = await askTeacher(buildSystemPrompt(topic, step), messages);
  const match = raw.match(/DIAGRAM:\s*([a-z-]+)\s*$/i);
  const diagram = match && (DIAGRAM_IDS as string[]).includes(match[1]) ? (match[1] as DiagramId) : undefined;
  const text = cleanMarkdown(raw.replace(/DIAGRAM:\s*[a-z-]+\s*$/i, '').trim());
  return { text, diagram };
}

// ---- Offline fallback: keyword search over this step's material ----
const STOP = new Set([
  'what', 'the', 'and', 'for', 'how', 'why', 'does', 'with', 'this', 'that', 'can', 'you', 'your', 'are', 'was',
  'about', 'explain', 'tell', 'when', 'should', 'which', 'not', 'from', 'into', 'between', 'mean', 'means', 'please',
  'want', 'know', 'like', 'just', 'there', 'have', 'they', 'them', 'who', 'where', 'its', 'use', 'make', 'get',
]);

const stem = (w: string) => w.replace(/ies$/, 'y').replace(/(ing|ed|es|s)$/, '');
const terms = (t: string) =>
  t.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)).map(stem);

function offlineReply(question: string, lesson: Lesson, stepTitle: string): TutorReply {
  const qTerms = Array.from(new Set(terms(question)));
  const wantsVisual = /\b(show|diagram|picture|image|visual|draw|see|illustrate)\b/i.test(question);
  const confused = /\b(confus\w*|understand\w*|unclear|explain again|slowly|lost)\b/i.test(question);

  const candidates: { q: string; a: string; diagram?: DiagramId }[] = [
    ...(lesson.faqs ?? []).map((f) => ({ q: f.q, a: f.a, diagram: f.diagram })),
    ...lesson.sections.map((s) => ({ q: s.heading, a: s.body, diagram: lesson.diagram })),
    { q: 'Key points', a: lesson.keyPoints.join(' ') },
    { q: 'Worked example', a: lesson.example },
  ];

  const scored = candidates
    .map((c) => {
      const head = new Set(terms(c.q));
      const body = new Set(terms(c.a));
      const score = qTerms.reduce((sum, t) => sum + (head.has(t) ? 3 : body.has(t) ? 1 : 0), 0);
      return { c, score };
    })
    .filter((x) => x.score > 0)
    .sort((x, y) => y.score - x.score)
    .slice(0, 2);

  if (scored.length === 0) {
    if (confused && lesson.sections.length > 0) {
      const first = lesson.sections[0];
      return { text: `${OFFLINE_NOTE}\n\nLet's go slowly. Here is the core idea.\n\n${first.heading}\n${first.body}`, diagram: lesson.diagram };
    }
    const topics = lesson.sections.map((s) => s.heading).join('; ');
    return { text: `${OFFLINE_NOTE}\n\nI could not match that question to this step. The ideas covered here are: ${topics}. Try asking about one of them by name.`, diagram: wantsVisual ? lesson.diagram : undefined };
  }

  return {
    text: `${OFFLINE_NOTE}\n\n${scored.map(({ c }) => `${c.q}\n${c.a}`).join('\n\n')}`,
    diagram: scored[0].c.diagram ?? (wantsVisual ? lesson.diagram : undefined),
  };
}
