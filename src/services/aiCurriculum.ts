import { outlineFor } from './outlines';
import { askTeacher } from './llm';
import { currentLanguage } from './language';
import { assembleJourney, buildMcqs, genericStep, makeStep, templateSource, templateTasks, type StepSource } from './simulatedAI';
import type { OutlineItem } from './outlines';
import type { Journey, LessonSection, LessonTask, Mcq, TaskFormat } from '../types';

// Writes each lesson with the AI teacher: teaching sections, worked example,
// three tasks in the journey's format, and five MCQs whose options come from that lesson.
const SYSTEM = `You are an expert teacher who writes lessons for a professional online course. Teach the way a patient, brilliant tutor would: start from first principles, explain why things work, use concrete examples and analogies, define terms, and avoid filler or vague generalities. Respond with valid JSON only, with no commentary.`;

const FORMAT_RULES: Record<TaskFormat, string> = {
  code: 'Tasks are Python programming problems. Each task is a precise problem the learner solves by writing code (for example: "Write a function that returns the second largest number in a list"). Criteria check correctness and edge cases.',
  screenshot: 'Tasks are build tasks. The learner builds or produces something and submits a screenshot as evidence. Each task says exactly what the screenshot must show.',
  text: 'Tasks ask the learner to choose a practical task related to the topic (name three examples in the task text) and write its numbered steps. Criteria check that the steps are specific, correct and complete.',
};

// Lessons are written in the course language chosen for the journey. Indian scripts need far more tokens per word.
const LESSON_TOKENS = 3500;
const LESSON_TOKENS_OTHER_LANGUAGE = 7500;

function languageRules(language: string, title: string): string {
  if (language === 'English') return '';
  return `
Language: write the whole lesson in ${language}, in its own script, in natural, clear ${language} that a student would use, with examples and real-world applications that make sense to a ${language}-speaking learner. This applies to every text value: the title, objective, overview, section headings and bodies, key points, example, takeaways, expected output, tasks, criteria, MCQ questions, options and explanations. Keep the JSON keys exactly as shown, in English. Keep code, commands, formulas and standard technical terms in English where that is how they are normally used, adding the ${language} explanation the first time. Also add the key "title": the lesson title "${title}" translated into ${language}.`;
}

function lessonPrompt(topic: string, description: string, difficulty: string, stage: OutlineItem, n: number, format: TaskFormat, language: string): string {
  return `Topic: ${topic}
Level: ${difficulty}
Learner's focus: ${description || 'general understanding'}
This is lesson ${n} of 10. Lesson title: "${stage.name}". Focus: ${stage.focus}.
Task format: ${FORMAT_RULES[format]}

Return a JSON object with exactly these keys:
{
  "objective": "one sentence",
  "overview": "2 to 3 sentences introducing the lesson",
  "sections": [{"heading": "...", "body": "..."}],
  "keyPoints": ["...", "...", "..."],
  "example": "a worked example of 70 to 110 words with concrete numbers or steps",
  "takeaways": ["...", "..."],
  "expectedOutput": "what good evidence looks like",
  "tasks": [{"title": "...", "criteria": ["...", "..."]}],
  "mcq": [{"question": "...", "options": ["...", "...", "...", "..."], "answer": 0, "explanation": "why the answer is right"}]
}
Requirements: "sections" has 3 or 4 items, each body 70 to 130 words of real teaching. "keyPoints" has exactly 3 items. "takeaways" has exactly 2. "tasks" has exactly 3 tasks in the stated format, each with 2 passing criteria. "mcq" has exactly 5 questions. Each MCQ must test a specific idea from THIS lesson. The four options must be distinct and plausible. The correct option must sit in a different position from question to question, and options must not be reused across questions.${languageRules(language, stage.name)}`;
}

function extractJson(raw: string): unknown {
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start < 0 || end < 0) throw new Error('no JSON in response');
  return JSON.parse(raw.slice(start, end + 1));
}

const isStrArr = (v: unknown, n: number): v is string[] =>
  Array.isArray(v) && v.length >= n && v.every((x) => typeof x === 'string' && x.trim().length > 0);

function toSource(data: unknown, stage: OutlineItem, topic: string, format: TaskFormat, index: number, language: string): StepSource {
  const d = data as Record<string, unknown>;
  const rawSections = Array.isArray(d.sections) ? (d.sections as { heading?: unknown; body?: unknown }[]) : [];
  const sections: LessonSection[] = rawSections.filter((s): s is LessonSection => typeof s.heading === 'string' && typeof s.body === 'string');
  const rawMcq = Array.isArray(d.mcq) ? (d.mcq as Record<string, unknown>[]) : [];
  const mcq: Mcq[] = rawMcq.map((q) => {
    const options = q.options;
    if (typeof q.question !== 'string' || !isStrArr(options, 4) || options.length !== 4 || typeof q.answer !== 'number' || q.answer < 0 || q.answer > 3 || typeof q.explanation !== 'string') {
      throw new Error('invalid MCQ');
    }
    return { question: q.question, options, answer: q.answer, explanation: q.explanation };
  });
  if (mcq.length !== 5) throw new Error('expected 5 MCQs');
  if (typeof d.overview !== 'string' || sections.length < 2 || !isStrArr(d.keyPoints, 3) || !isStrArr(d.takeaways, 2) || typeof d.example !== 'string') {
    throw new Error('incomplete lesson');
  }

  const rawTasks = Array.isArray(d.tasks) ? (d.tasks as Record<string, unknown>[]) : [];
  const tasks: LessonTask[] = rawTasks
    .filter((t) => typeof t.title === 'string' && isStrArr(t.criteria, 1))
    .map((t) => ({ title: t.title as string, criteria: t.criteria as string[], artifact: format }))
    .slice(0, 3);

  const title = language !== 'English' && typeof d.title === 'string' && d.title.trim() ? d.title.trim().slice(0, 200) : stage.name;
  return {
    name: title,
    focus: stage.focus,
    objective: typeof d.objective === 'string' ? d.objective : `Understand ${stage.focus} as it applies to ${topic}.`,
    activity: `Complete the tasks for ${stage.name.toLowerCase()} in ${topic}.`,
    instructions: ['Read the lesson fully, including the worked example.', 'Complete the tasks and attach your evidence.', 'Answer the MCQ without notes, then review the explanations.'],
    expectedOutput: typeof d.expectedOutput === 'string' ? d.expectedOutput : `Evidence showing ${stage.name.toLowerCase()} in ${topic}.`,
    tasks: tasks.length >= 2 ? tasks : templateTasks(stage.name, stage.focus, stage.practice, topic, format, index),
    mcq,
    lesson: {
      overview: d.overview as string,
      sections,
      keyPoints: d.keyPoints as string[],
      example: d.example as string,
      takeaways: d.takeaways as string[],
      ...(language !== 'English' ? { language } : {}),
    },
  };
}

// Writes all 10 lessons. If one lesson fails, that lesson falls back to the built-in outline.
export async function generateJourneyAI(
  topic: string,
  description: string,
  difficulty: string,
  format: TaskFormat,
  subject: string,
  onProgress?: (lessonNumber: number) => void,
  // The course language chosen for this journey; the interface language only when none was given.
  language: string = currentLanguage(),
): Promise<{ journey: Journey; fallbackLessons: number }> {
  const stages = outlineFor(subject);
  const fallback = stages.map((s) => genericStep(topic, s, description));
  const sources: StepSource[] = [];
  const tokens = language === 'English' ? LESSON_TOKENS : LESSON_TOKENS_OTHER_LANGUAGE;
  let fallbackLessons = 0;
  for (let i = 0; i < stages.length; i++) {
    onProgress?.(i + 1);
    try {
      const raw = await askTeacher(SYSTEM, [{ role: 'user', content: lessonPrompt(topic, description, difficulty, stages[i], i + 1, format, language) }], tokens);
      sources.push(toSource(extractJson(raw), stages[i], topic, format, i, language));
    } catch {
      // The built-in template is English, whatever language was asked for.
      fallbackLessons++;
      sources.push(templateSource(fallback[i], topic, buildMcqs(fallback, i), format, i));
    }
  }
  const journey = assembleJourney(topic, description, difficulty, sources.map((src, i) => makeStep(src, i, topic)), format);
  return { journey, fallbackLessons };
}
