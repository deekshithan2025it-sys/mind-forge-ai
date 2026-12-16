import { api } from './api';
import { aiEnabled, askTeacher, decisionModelEnabled, markingAvailable, type ContentBlock } from './llm';
import type { LessonTask, TaskFormat } from '../types';

export interface Grade {
  score: number; // 0 to 10
  criteria: boolean[];
  feedback: string;
}

const SYSTEM = 'You are a fair, rigorous examiner for a practical online course. Judge the submission only against the stated passing criteria. Be specific and constructive. Respond with valid JSON only.';

// Marks one task with the AI. Code, screenshots and written steps are all checked.
export async function gradeTask(task: LessonTask, submission: string, format: TaskFormat, runOutput?: string): Promise<Grade> {
  if (!submission.trim()) {
    return { score: 0, criteria: task.criteria.map(() => false), feedback: 'Nothing was submitted for this task.' };
  }
  if (!markingAvailable(format)) throw new Error('AI marking is not set up on the server. Add ANTHROPIC_API_KEY (screenshots) or NVIDIA_API_KEY (text and code) to backend/.env and restart the backend.');

  // The chat model marks first: it is fast and writes specific feedback. Text and code fall back
  // to the slower NVIDIA decision model if the chat model is not set up or fails.
  if (format === 'screenshot' || !decisionModelEnabled()) return gradeWithChat(task, submission, format, runOutput);
  if (aiEnabled()) {
    try {
      return await gradeWithChat(task, submission, format, runOutput);
    } catch {
      // Use the decision model below.
    }
  }
  const result = await api.aiGrade({ taskTitle: task.title, criteria: task.criteria, submission, format, runOutput });
  return { score: result.score, criteria: result.criteria, feedback: result.feedback };
}

async function gradeWithChat(task: LessonTask, submission: string, format: TaskFormat, runOutput?: string): Promise<Grade> {
  const criteria = task.criteria.map((c, i) => `${i + 1}. ${c}`).join('\n');
  const brief = `Task: ${task.title}\nPassing criteria:\n${criteria}`;
  const blocks: ContentBlock[] = [];

  if (format === 'screenshot') {
    const match = /^data:image\/(jpeg|png);base64,(.*)$/.exec(submission);
    if (!match) throw new Error('Please upload a screenshot image.');
    blocks.push({ type: 'image', source: { type: 'base64', media_type: match[1] === 'png' ? 'image/png' : 'image/jpeg', data: match[2] } });
    blocks.push({ type: 'text', text: `${brief}\n\nThe learner submitted the screenshot above as evidence. Judge whether it shows the required result.` });
  } else if (format === 'code') {
    const output = runOutput !== undefined ? `\n\nOutput when the code was run:\n${runOutput || '(no output)'}` : '';
    blocks.push({ type: 'text', text: `${brief}\n\nThe learner's code:\n${submission}${output}\n\nCheck that the code is correct against the task, including edge cases.` });
  } else {
    blocks.push({ type: 'text', text: `${brief}\n\nThe learner's written steps:\n${submission}\n\nJudge whether the steps are specific, correct and complete.` });
  }
  blocks.push({
    type: 'text',
    text: 'Respond with JSON only: {"score": integer from 0 to 10, "criteria": [true or false for each criterion, in order], "feedback": "two or three sentences of specific feedback"}',
  });

  const raw = await askTeacher(SYSTEM, [{ role: 'user', content: blocks }], 500);
  const parsed = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1)) as { score: unknown; criteria: unknown; feedback: unknown };
  const score = Math.max(0, Math.min(10, Math.round(Number(parsed.score)) || 0));
  const flags: unknown[] = Array.isArray(parsed.criteria) ? parsed.criteria : [];
  const met = task.criteria.map((_, i) => flags[i] === true);
  return { score, criteria: met, feedback: typeof parsed.feedback === 'string' ? parsed.feedback : 'Marked by AI.' };
}
