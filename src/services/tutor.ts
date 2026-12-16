import { diagramFor, diagramIds } from './diagrams';
import { api, ApiError, streamAiMessages } from './api';
import { aiEnabled, aiFlagsAllOff, askTeacher, decisionModelEnabled, refreshAiFlags, type LlmMessage } from './llm';
import type { ChatMessage, DiagramId, Lesson, SourceRef, Step } from '../types';
import { replyLanguageRule } from './language';
import { citedSources, retrievalQuery, retrieveSources, sourcesBlock, stripUnknownCitations, type Source } from './rag';

// Nova, the AI assistant on each lesson. When a chat model is set up on the server (Anthropic, or
// the NVIDIA-hosted chat model), it answers like a full AI assistant, streaming the answer and
// remembering the conversation.
// If that fails, the NVIDIA decision model picks the lesson passage that best answers the
// question (it chooses, it does not write text). With neither, it uses an offline search.
export interface TutorReply {
  text: string;
  diagram?: DiagramId;
  // Nova's updated private notes about the learner, stored with the reply.
  memory?: string;
  // The course passages the answer cited.
  sources?: SourceRef[];
}

// Where the student is in their journey, so Nova can use what it noted in other lessons.
export interface JourneyContext {
  steps: Step[];
  index: number;
  // Lets Nova search this journey's other lessons (RAG).
  journeyId?: string;
}

const OFFLINE_NOTE =
  "Nova's AI is not available right now, so here are the closest parts of this lesson. Please try again in a few minutes.";

// How much conversation Nova re-reads before each answer.
// The server accepts up to 80 messages and 20000 characters per message.
const HISTORY_MESSAGES = 40;
const MESSAGE_CHARS = 19000;
// The server accepts instructions up to 60000 characters.
const SYSTEM_CHARS = 58000;
const HISTORY_CHARS = 30000;
// Room for long answers with code and tables.
const ANSWER_TOKENS = 3000;
const OTHER_LESSON_NOTES = 4;
const NOTE_CHARS = 600;

// The latest notes Nova kept in a lesson's conversation.
function latestMemory(chat: ChatMessage[]): string | undefined {
  for (let i = chat.length - 1; i >= 0; i--) {
    const m = chat[i].memory?.trim();
    if (m) return m;
  }
  return undefined;
}

// Nova's notes from the nearest other lessons in this journey that have a conversation.
function otherLessonNotes(context?: JourneyContext): string {
  if (!context) return '';
  return context.steps
    .map((s, i) => ({ s, i, memory: i === context.index ? undefined : latestMemory(s.chat) }))
    .filter((x) => x.memory)
    .sort((a, b) => Math.abs(a.i - context.index) - Math.abs(b.i - context.index))
    .slice(0, OTHER_LESSON_NOTES)
    .sort((a, b) => a.i - b.i)
    .map((x) => `- Lesson ${x.i + 1}, "${x.s.title}": ${x.memory!.slice(0, NOTE_CHARS)}`)
    .join('\n');
}

// How the student has done on this lesson's quiz and task so far.
function progressNote(step: Step): string {
  const parts: string[] = [];
  if (step.mcqStatus === 'completed' && step.mcqScore !== undefined) parts.push(`quiz ${step.mcqScore}/${step.mcq.length}`);
  if (step.taskScore !== undefined) parts.push(`practical task ${step.taskScore}/10`);
  const feedback = (step.taskFeedback ?? []).filter(Boolean).join(' ').slice(0, 400);
  return parts.length ? `${parts.join(', ')}${feedback ? `. Task feedback: ${feedback}` : ''}` : 'no quiz or task attempted yet';
}

function buildSystemPrompt(topic: string, step: Step, history: ChatMessage[], context?: JourneyContext, sources: Source[] = []): string {
  const l = step.lesson;
  const sections = l.sections.map((s) => `### ${s.heading}\n${s.body}`).join('\n\n');
  const faqs = (l.faqs ?? []).map((f) => `Q: ${f.q}\nA: ${f.a}`).join('\n\n');
  const diagrams = diagramIds().map((id) => `- ${id}: ${diagramFor(id)?.title ?? id}`).join('\n');
  const notes = latestMemory(history);
  const elsewhere = otherLessonNotes(context);
  const language = replyLanguageRule();
  const languageRule = language ? `\n\n${language}` : '';
  return `You are Nova, the AI assistant in MindForge AI, a learning platform. The student is learning "${topic}" and is currently on the lesson "${step.title}". Your name is simply Nova: never call yourself a professor or use any title. If asked who you are, say you are Nova, the AI assistant in MindForge AI.

Be as capable and helpful as the best AI assistants:
- Answer whatever the student asks, fully and accurately: questions about this lesson, the wider subject, other topics, coding, maths, writing, study or career advice. Do not refuse a reasonable question just because it is outside the lesson. When the lesson is relevant, use it and connect your answer to it.
- Lead with the direct answer, then the explanation.
- Match the length to the question: a short, natural reply to a greeting or a simple question; a thorough, well-structured answer to a complex one. Do not pad.
- Format with Markdown: **bold** for key terms, bullet or numbered lists for steps and options, tables for comparisons, fenced code blocks with the language name for any code, and ## headings only for long answers. Short answers need no headings.
- Use concrete examples and analogies. Define technical terms the first time you use them.
- Be honest about uncertainty and never invent facts, sources or numbers.
- Ask a short follow-up or check question only when it genuinely helps; not after every answer.${languageRule}

Your manner: warm, clear and encouraging, with the calm confidence of an experienced teacher. Courteous and friendly, no slang, an occasional light touch of humour.

You remember the conversation. Before every answer:
1. Re-read the whole conversation above and your notes below.
2. Work out what the student is really asking now. Short follow-ups such as "why?", "example?", "more", "I don't get it" or "what about that?" refer to the previous exchange.
3. Look for signs the student did not understand: saying so, asking the same thing again in other words, a wrong answer to your question, or a question that shows a misconception. Pin down exactly which idea was unclear.
4. If an earlier explanation did not land, do not repeat it. Explain that point a different way: simpler words, a new analogy, smaller steps or a worked example, starting from something the student already understands.
5. If the student answered your question, say whether they were right and why, and correct any misconception gently.
6. Refer back to earlier parts of the conversation naturally when it helps, and stay consistent with what you said before.
7. Adapt to how this student learns best, as recorded in your notes.

Your notes about this student in this lesson:
${notes ?? '(none yet: this is the start of your conversation in this lesson)'}
${elsewhere ? `\nYour notes from this student's other lessons in this journey:\n${elsewhere}\n` : ''}
Student's progress on this lesson: ${progressNote(step)}.

Lesson material (use it when relevant):
Objective: ${step.objective}
Overview: ${l.overview}

${sections}

Key points: ${l.keyPoints.join(' | ')}
Worked example: ${l.example}
Takeaways: ${l.takeaways.join(' | ')}
${faqs ? `\nCommon questions:\n${faqs}` : ''}

If one of these diagrams would genuinely help, add a last line exactly like "DIAGRAM: <id>" after your answer. Otherwise add nothing:
${diagrams}

Besides the lesson above, these passages were retrieved for this question from the student's journey, the course library and the MindForge AI guide.
${sourcesBlock(sources)}

Your notes are private: never mention them in your answer.`;
}

// After each answer, Nova rewrites its private notes about the student. This runs in the
// background, so the student sees the answer without waiting for it.
export async function updateLearnerNotes(topic: string, step: Step, chat: ChatMessage[]): Promise<string | undefined> {
  if (!aiEnabled()) return undefined;
  const previous = latestMemory(chat);
  const recent = chat
    .slice(-6)
    .map((m) => `${m.role === 'user' ? 'Student' : 'Nova'}: ${m.text.slice(0, 1500)}`)
    .join('\n\n');
  const system = 'You keep a teacher\'s private notes about one student. Respond with the notes only: plain text, at most 80 words, no heading.';
  const prompt = `Course: "${topic}". Lesson: "${step.title}".

Previous notes:
${previous ?? '(none yet)'}

Latest conversation:
${recent}

Rewrite the notes in full, keeping what still matters and adding what the latest conversation shows:
- what the student has understood,
- what confused them, exactly, and whether it is now resolved,
- which explanations, analogies or examples worked or did not,
- how they seem to learn best (for example examples first, step by step, short answers).`;
  const raw = await askTeacher(system, [{ role: 'user', content: prompt }], 400);
  const notes = raw.replace(/<\/?memory>/gi, '').trim().slice(0, 1500);
  return notes || undefined;
}

// Recent conversation, newest kept, within a size budget.
function recentHistory(history: ChatMessage[]): LlmMessage[] {
  const picked: LlmMessage[] = [];
  let chars = 0;
  for (const m of history.slice(-HISTORY_MESSAGES).reverse()) {
    chars += m.text.length;
    if (chars > HISTORY_CHARS && picked.length > 0) break;
    picked.unshift({ role: m.role === 'user' ? 'user' : 'assistant', content: m.text.slice(0, MESSAGE_CHARS) });
  }
  // The chat model expects the conversation to start with the student.
  while (picked.length > 0 && picked[0].role === 'assistant') picked.shift();
  return picked;
}

// What to show while an answer is still being written: hides a diagram line as it starts to appear.
export function visibleText(raw: string): string {
  return raw.replace(/(?:^|\n)\s*D(?:I(?:A(?:G(?:R(?:A(?:M(?::[^\n]*)?)?)?)?)?)?)?\s*$/i, '').trimEnd();
}

// Splits the model's output into the answer and an optional diagram.
export function parseNovaReply(raw: string): TutorReply {
  let body = raw.replace(/<memory>[\s\S]*?(?:<\/memory>|$)/i, '').trim();
  const diagramMatch = body.match(/DIAGRAM:\s*([a-z-]+)\s*$/i);
  const diagram = diagramMatch && (diagramIds() as string[]).includes(diagramMatch[1]) ? (diagramMatch[1] as DiagramId) : undefined;
  body = body.replace(/DIAGRAM:\s*[a-z-]+\s*$/i, '').trim();
  return { text: body, diagram };
}

export interface ReplyOptions {
  // Called with the answer so far, each time more of it arrives.
  onText?: (textSoFar: string) => void;
  // Stops the answer early; the part written so far is kept.
  signal?: AbortSignal;
}

export async function replyTo(
  question: string,
  step: Step,
  topic: string,
  history: ChatMessage[],
  context?: JourneyContext,
  options: ReplyOptions = {},
): Promise<TutorReply> {
  // If no AI was found at sign-in, ask the server again before giving an offline answer.
  if (aiFlagsAllOff()) await refreshAiFlags();
  if (aiEnabled()) {
    // Retrieval (RAG): the passages of this journey, the course library and the guide that best answer the question.
    const sources = await retrieveSources(retrievalQuery(question, history), {
      scopes: ['journey', 'course', 'help'],
      journeyId: context?.journeyId,
      step: step.number,
      limit: 6,
    });
    const request = chatRequest(question, step, topic, history, context, sources);
    const withSources = (reply: TutorReply): TutorReply => {
      const text = stripUnknownCitations(reply.text, sources.length);
      return { ...reply, text, sources: citedSources(text, sources), memory: latestMemory(history) };
    };
    try {
      return withSources(await chatReply(request, options, sources.length));
    } catch {
      if (options.signal?.aborted) return { text: '' };
    }
    // One more try the ordinary way: the server tries every model again, including the backups.
    try {
      const reply = parseNovaReply(await askTeacher(...request));
      if (reply.text) {
        options.onText?.(stripUnknownCitations(reply.text, sources.length));
        return withSources(reply);
      }
    } catch {
      if (options.signal?.aborted) return { text: '' };
    }
    // The AI is set up but did not answer this time. Picking a lesson passage would not answer
    // the question (for example a greeting), so say so plainly instead.
    return { text: NOVA_BUSY };
  }
  if (!decisionModelEnabled()) return offlineReply(question, step.lesson, step.title);
  try {
    return await nvidiaReply(question, step.lesson, step.title);
  } catch {
    const fallback = offlineReply(question, step.lesson, step.title);
    return { ...fallback, text: `Nova could not be reached, so this answer comes from a keyword search.\n\n${fallback.text}` };
  }
}

export const NOVA_BUSY = "Sorry, I couldn't answer just now because the AI service is busy. Please send your message again in a moment.";

type ChatRequest = [system: string, messages: LlmMessage[], maxTokens: number];

function chatRequest(
  question: string,
  step: Step,
  topic: string,
  history: ChatMessage[],
  context: JourneyContext | undefined,
  sources: Source[],
): ChatRequest {
  const messages: LlmMessage[] = [...recentHistory(history), { role: 'user', content: question.slice(0, MESSAGE_CHARS) }];
  return [buildSystemPrompt(topic, step, history, context, sources).slice(0, SYSTEM_CHARS), messages, ANSWER_TOKENS];
}

// The chat model writes the answer as it streams in, re-reading the conversation and its notes about the student.
async function chatReply([system, messages, maxTokens]: ChatRequest, options: ReplyOptions, sourceCount: number): Promise<TutorReply> {
  const body = { system, messages, maxTokens };
  let soFar = '';
  let raw: string;
  try {
    raw = await streamAiMessages(
      body,
      (piece) => {
        soFar += piece;
        options.onText?.(stripUnknownCitations(visibleText(soFar), sourceCount));
      },
      options.signal,
    );
  } catch (err) {
    // A server without the streaming address (for example while a new version is still deploying)
    // still answers the ordinary way.
    if (!(err instanceof ApiError) || (err.status !== 404 && err.status !== 405)) throw err;
    raw = await askTeacher(body.system, body.messages, body.maxTokens);
  }
  const reply = parseNovaReply(raw);
  if (!reply.text && !options.signal?.aborted) throw new Error('Nova returned an empty answer.');
  return reply;
}

// ---- NVIDIA mentor: the decision model picks the passage that best answers the question ----
const NVIDIA_NOTE = 'Nova picked this answer from the lesson.';
// Below this probability the model is unsure, so the reply says the lesson may not cover the question.
const NVIDIA_MIN_PROBABILITY = 0.5;
const MAX_PASSAGES = 30;
const MAX_PASSAGE_CHARS = 1500;

interface Passage {
  q: string;
  a: string;
  diagram?: DiagramId;
}

function lessonPassages(lesson: Lesson): Passage[] {
  const all: Passage[] = [
    ...(lesson.faqs ?? []).map((f) => ({ q: f.q, a: f.a, diagram: f.diagram })),
    ...lesson.sections.map((s) => ({ q: s.heading, a: s.body, diagram: lesson.diagram })),
    { q: 'Key points', a: lesson.keyPoints.join(' ') },
    { q: 'Worked example', a: lesson.example },
  ];
  return all.filter((p) => p.a.trim());
}

async function nvidiaReply(question: string, lesson: Lesson, stepTitle: string): Promise<TutorReply> {
  const candidates = lessonPassages(lesson).slice(0, MAX_PASSAGES);
  const passages = Object.fromEntries(candidates.map((c, i) => [`p${i + 1}`, `${c.q}: ${c.a}`.slice(0, MAX_PASSAGE_CHARS)]));
  const { choice, probability } = await api.aiMentor({ question, lessonTitle: stepTitle, passages });
  const topics = lesson.sections.map((s) => s.heading).join('; ');

  // The backend always offers a "none" option, chosen when no passage answers the question.
  if (choice === 'none') {
    return { text: `${NVIDIA_NOTE}\n\nThis lesson does not cover that question. The ideas covered here are: ${topics}. Try asking about one of them, or check the other lessons in this journey.` };
  }

  const picked = candidates[Number(choice.slice(1)) - 1];
  if (!picked) throw new Error('The mentor chose a passage that does not exist.');
  const wantsVisual = /\b(show|diagram|picture|image|visual|draw|see|illustrate)\b/i.test(question);

  if (probability < NVIDIA_MIN_PROBABILITY) {
    return {
      text: `${NVIDIA_NOTE}\n\nThis lesson may not answer that directly. The closest part is below. The ideas covered here are: ${topics}.\n\n${picked.q}\n${picked.a}`,
      diagram: wantsVisual ? lesson.diagram : undefined,
    };
  }
  return { text: `${NVIDIA_NOTE}\n\n${picked.q}\n${picked.a}`, diagram: picked.diagram ?? (wantsVisual ? lesson.diagram : undefined) };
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

  const candidates = lessonPassages(lesson);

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
