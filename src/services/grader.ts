import { currentLanguage } from './language';
import { api } from './api';
import { aiEnabled, askTeacher, decisionModelEnabled, markingAvailable, type ContentBlock } from './llm';
import { decodeSubmission, hasEvidence, submissionImages, type TaskSubmission } from './submission';
import type { LessonTask, TaskFormat } from '../types';

export interface Grade {
  score: number; // 0 to 10
  criteria: boolean[];
  feedback: string;
}

const SYSTEM =
  'You are a fair, rigorous examiner for a practical online course. Judge the submission only against the stated passing criteria, using every piece of evidence provided (typed work, attached documents and images). Be specific and constructive. Respond with valid JSON only.';

// The AI sees at most this many pictures per task, and this much document text.
const MAX_IMAGES = 6;
const MAX_DOCUMENT_CHARS = 40000;

export const MARKING_OFF_MESSAGE = 'AI marking is not available right now. Please try again in a few minutes.';

// Whether a task's evidence can be marked now: pictures need an AI that can read images.
export function canMark(format: TaskFormat, submission?: TaskSubmission): boolean {
  const needsVision = format === 'screenshot' || (submission ? submissionImages(submission).length > 0 : false);
  return markingAvailable(needsVision ? 'screenshot' : format);
}

// Marks one task with the AI. note is the stored submission (see services/submission.ts).
export async function gradeTask(task: LessonTask, note: string, format: TaskFormat, runOutput?: string): Promise<Grade> {
  const submission = decodeSubmission(note, format);
  if (!hasEvidence(submission)) {
    return { score: 0, criteria: task.criteria.map(() => false), feedback: 'Nothing was submitted for this task.' };
  }
  if (!canMark(format, submission)) throw new Error(MARKING_OFF_MESSAGE);

  const hasPictures = submissionImages(submission).length > 0;
  // The chat model marks first: it is fast, reads documents and images, and writes specific feedback.
  // Text-only work falls back to the slower NVIDIA decision model if the chat model is unavailable.
  if (hasPictures || !decisionModelEnabled()) return gradeWithChat(task, submission, format, runOutput);
  if (aiEnabled()) {
    try {
      return await gradeWithChat(task, submission, format, runOutput);
    } catch {
      // Use the decision model below.
    }
  }
  const result = await api.aiGrade({
    taskTitle: task.title,
    criteria: task.criteria,
    submission: allText(submission).slice(0, 20000),
    format: format === 'code' ? 'code' : 'text',
    runOutput,
  });
  return { score: result.score, criteria: result.criteria, feedback: result.feedback };
}

function documentsText(s: TaskSubmission): string {
  return s.attachments
    .filter((a) => a.kind === 'document' && a.text)
    .map((a) => `--- Attached document: ${a.name}${a.truncated ? ' (only the first part was read)' : ''} ---\n${a.text}`)
    .join('\n\n')
    .slice(0, MAX_DOCUMENT_CHARS);
}

function allText(s: TaskSubmission): string {
  return [s.text.trim(), documentsText(s)].filter(Boolean).join('\n\n');
}

function imageBlock(dataUrl: string): ContentBlock | null {
  const match = /^data:image\/(jpeg|png);base64,(.*)$/.exec(dataUrl);
  if (!match) return null;
  return { type: 'image', source: { type: 'base64', media_type: match[1] === 'png' ? 'image/png' : 'image/jpeg', data: match[2] } };
}

async function gradeWithChat(task: LessonTask, s: TaskSubmission, format: TaskFormat, runOutput?: string): Promise<Grade> {
  const criteria = task.criteria.map((c, i) => `${i + 1}. ${c}`).join('\n');
  const blocks: ContentBlock[] = [];

  const pictures = submissionImages(s).slice(0, MAX_IMAGES);
  pictures.forEach((p, i) => {
    const block = imageBlock(p.dataUrl);
    if (!block) return;
    blocks.push({ type: 'text', text: `Image ${i + 1}: ${p.label}` });
    blocks.push(block);
  });

  const parts: string[] = [`Task: ${task.title}\nPassing criteria:\n${criteria}`];
  const typed = s.text.trim();
  if (format === 'code') {
    parts.push(typed ? `The learner's code:\n${typed}` : 'The learner did not type any code.');
    if (runOutput !== undefined) parts.push(`Output when the code was run:\n${runOutput || '(no output)'}`);
  } else if (typed) {
    parts.push(`The learner's written answer:\n${typed}`);
  }
  const docs = documentsText(s);
  if (docs) parts.push(`The learner attached these documents (their text is below):\n${docs}`);
  if (pictures.length) parts.push(`The learner also provided the ${pictures.length} image(s) above as evidence (screenshots or pictures from their documents).`);

  parts.push(
    [
      'Judge each criterion against all of the evidence.',
      format === 'code' ? 'Check that the code is correct for the task, including edge cases.' : '',
      format === 'screenshot' ? 'Judge whether the images actually show the required result.' : '',
      'If a criterion asks for specific evidence (for example a screenshot, a chart, a document or a particular result) and that evidence is missing, or does not show what is required, that criterion is not met.',
      'Evidence that is unrelated to this task earns no credit.',
    ]
      .filter(Boolean)
      .join(' '),
  );
  parts.push(
    'Respond with JSON only: {"score": integer from 0 to 10, "criteria": [true or false for each criterion, in order], "feedback": "two or three sentences of specific feedback that mention what the evidence shows"}',
  );
  // The evidence may be in any language; the feedback is written in the learner's language.
  const language = currentLanguage();
  parts.push(
    language === 'English'
      ? 'The submission may be written in any language; judge what it says, not the language.'
      : `The submission may be written in any language; judge what it says, not the language. Write the "feedback" value in ${language}, in its own script, keeping technical terms and code as they are. Keep the JSON keys in English.`,
  );
  blocks.push({ type: 'text', text: parts.join('\n\n') });

  const raw = await askTeacher(SYSTEM, [{ role: 'user', content: blocks }], language === 'English' ? 700 : 1400);
  const parsed = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1)) as { score: unknown; criteria: unknown; feedback: unknown };
  const score = Math.max(0, Math.min(10, Math.round(Number(parsed.score)) || 0));
  const flags: unknown[] = Array.isArray(parsed.criteria) ? parsed.criteria : [];
  const met = task.criteria.map((_, i) => flags[i] === true);
  return { score, criteria: met, feedback: typeof parsed.feedback === 'string' ? parsed.feedback : 'Marked by AI.' };
}
