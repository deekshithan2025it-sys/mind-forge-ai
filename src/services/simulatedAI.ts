import type { CurriculumStep } from './curriculum';
import { outlineFor, type OutlineItem } from './outlines';
import { pyProblems, tpl, tplList, tplTask } from './content';
import type { DiagramId, Faq, Journey, Lesson, LessonTask, Mcq, Step, TaskFormat } from '../types';

// Built-in lesson outline and fallback generator. The AI teacher (aiCurriculum.ts)
// replaces this content when an API key is configured. Every sentence, problem and
// outline here comes from the course content in the database (see content.ts).

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export interface StepSource {
  name: string;
  focus: string;
  objective: string;
  activity: string;
  instructions: string[];
  expectedOutput: string;
  tasks: LessonTask[];
  lesson: Lesson;
  mcq: Mcq[];
  extra?: { diagram?: DiagramId; faqs: Faq[] };
}

export function genericStep(topic: string, s: OutlineItem, description: string): CurriculumStep {
  const vars = { topic, name: s.name, nameLower: s.name.toLowerCase(), focus: s.focus, practice: s.practice, description };
  const context = description ? tpl('lesson.context', vars) : '';
  return {
    name: s.name,
    focus: s.focus,
    practice: s.practice,
    objective: tpl('step.objective', vars),
    activity: tpl('step.activity', vars),
    lesson: {
      overview: tpl('lesson.overview', { ...vars, context }),
      sections: [
        { heading: tpl('lesson.section.what.heading', vars), body: tpl('lesson.section.what.body', vars) },
        { heading: tpl('lesson.section.why.heading', vars), body: tpl('lesson.section.why.body', vars) },
        { heading: tpl('lesson.section.think.heading', vars), body: tpl('lesson.section.think.body', vars) },
      ],
      keyPoints: [tpl('lesson.keypoint.1', vars), tpl('lesson.keypoint.2', vars), tpl('lesson.keypoint.3', vars)],
      example: tpl('lesson.example', vars),
      takeaways: [tpl('lesson.takeaway.1', vars), tpl('lesson.takeaway.2', vars)],
    },
  };
}

// Each MCQ draws its correct answer and distractors from different lessons in
// the same journey, so the options differ from question to question.
function distractors(pool: string[], correct: string, seed: number): string[] {
  const unique = Array.from(new Set(pool.filter((x) => x !== correct)));
  const out: string[] = [];
  for (let k = 0; k < unique.length && out.length < 3; k++) {
    const candidate = unique[(seed * 3 + k * 5) % unique.length];
    if (!out.includes(candidate)) out.push(candidate);
  }
  const fillers = [tpl('mcq.distractor.1'), tpl('mcq.distractor.2'), tpl('mcq.distractor.3')];
  while (out.length < 3) out.push(fillers[out.length]);
  return out;
}

export function buildMcqs(curriculum: CurriculumStep[], index: number): Mcq[] {
  const c = curriculum[index];
  const others = curriculum.filter((_, i) => i !== index);
  const name = { name: c.name };
  const specs = [
    { question: tpl('mcq.question.keyPoint', name), correct: c.lesson.keyPoints[0], pool: others.flatMap((o) => o.lesson.keyPoints) },
    { question: tpl('mcq.question.takeaway', name), correct: c.lesson.takeaways[0], pool: others.flatMap((o) => o.lesson.takeaways) },
    { question: tpl('mcq.question.focus', name), correct: c.focus, pool: others.map((o) => o.focus) },
    { question: tpl('mcq.question.activity', name), correct: c.activity, pool: others.map((o) => o.activity) },
    { question: tpl('mcq.question.practice', name), correct: c.lesson.keyPoints[2], pool: others.flatMap((o) => o.lesson.keyPoints) },
  ];
  const explanation = tpl('mcq.explanation', name);
  return specs.map((sp, i) => {
    const options = [sp.correct, ...distractors(sp.pool, sp.correct, index + i)];
    const rotation = (i + index) % 4;
    const rotated = options.map((_, k) => options[(k + rotation) % 4]);
    return {
      question: sp.question,
      options: rotated,
      answer: rotated.indexOf(sp.correct),
      explanation,
    };
  });
}

// Three tasks per lesson in the journey's format.
export function templateTasks(name: string, focus: string, practice: string, topic: string, format: TaskFormat, index: number): LessonTask[] {
  const vars = { name, nameLower: name.toLowerCase(), focus, practice, topic };
  if (format === 'code') {
    const problems = pyProblems();
    const criteria = tplTask('task.code').criteria;
    return [0, 1, 2].map((k) => ({
      title: problems[(index * 3 + k) % problems.length],
      criteria,
      artifact: 'code',
    }));
  }
  if (format === 'screenshot') {
    return ['task.screenshot.1', 'task.screenshot.2', 'task.screenshot.3'].map((key) => ({ ...tplTask(key, vars), artifact: 'screenshot' }));
  }
  return ['task.text.1', 'task.text.2', 'task.text.3'].map((key) => ({ ...tplTask(key, vars), artifact: 'text' }));
}

export function templateSource(c: CurriculumStep, topic: string, mcq: Mcq[], format: TaskFormat, index: number): StepSource {
  return {
    name: c.name,
    focus: c.focus,
    objective: c.objective,
    activity: c.activity,
    instructions: tplList('step.instructions'),
    expectedOutput: tpl('step.expectedOutput', { nameLower: c.name.toLowerCase(), topic }),
    tasks: templateTasks(c.name, c.focus, c.practice, topic, format, index),
    lesson: c.lesson,
    mcq,
  };
}

export function makeStep(src: StepSource, i: number, topic: string): Step {
  return {
    id: uid(),
    number: i + 1,
    title: `${src.name}: ${topic}`,
    objective: src.objective,
    lesson: { ...src.lesson, diagram: src.extra?.diagram, faqs: src.extra?.faqs ?? [] },
    activity: src.activity,
    instructions: src.instructions,
    expectedOutput: src.expectedOutput,
    skills: [src.name, `${topic} practice`],
    status: 'pending',
    mcq: src.mcq,
    mcqStatus: 'not_attempted',
    mcqAttempts: 0,
    tasks: src.tasks,
    taskNotes: [],
    taskAttempts: 0,
    chat: [],
  };
}

export function assembleJourney(topic: string, description: string, difficulty: string, steps: Step[], format: TaskFormat): Journey {
  return { id: uid(), topic, description, difficulty, createdAt: new Date().toISOString(), steps, finalAttempts: 0, taskFormat: format };
}

export function generateJourney(topic: string, description: string, difficulty: string, format: TaskFormat = 'text', outlineTopic: string = topic): Journey {
  const curriculum: CurriculumStep[] = outlineFor(outlineTopic).map((s) => genericStep(topic, s, description));
  const extras: Record<string, { diagram?: DiagramId; faqs: Faq[] }> = {};
  const steps = curriculum.map((c, i) => {
    const src = templateSource(c, topic, buildMcqs(curriculum, i), format, i);
    src.extra = extras[c.name];
    return makeStep(src, i, topic);
  });
  return assembleJourney(topic, description, difficulty, steps, format);
}

// Final MCQ: five questions drawn from across the journey (4 marks each = 20).
export function finalQuestions(journey: Journey): Mcq[] {
  return journey.steps.filter((_, i) => i % 2 === 0).slice(0, 5).map((s) => s.mcq[1]);
}

// Final tasks: three integrative tasks in the journey's format (30 marks).
export function finalTasks(journey: Journey): LessonTask[] {
  const format = journey.taskFormat ?? 'text';
  const vars = {
    topic: journey.topic,
    first: journey.steps[0].title,
    middle: journey.steps[Math.floor(journey.steps.length / 2)].title,
    last: journey.steps[journey.steps.length - 1].title,
  };
  if (format === 'code') {
    return [tplTask('final.code.1', vars), tplTask('final.code.2', vars), tplTask('final.code.3', vars)].map((t) => ({ ...t, artifact: 'code' }));
  }
  if (format === 'screenshot') {
    return [tplTask('final.screenshot.1', vars), tplTask('final.screenshot.2', vars), tplTask('final.screenshot.3', vars)].map((t) => ({ ...t, artifact: 'screenshot' }));
  }
  return [tplTask('final.text.1', vars), tplTask('final.text.2', vars), tplTask('final.text.3', vars)].map((t) => ({ ...t, artifact: 'text' }));
}

export function generateSummary(step: Step): string {
  const mcq = step.mcqStatus === 'completed'
    ? tpl('summary.mcqScore', { score: String(step.mcqScore) })
    : step.mcqStatus === 'skipped' ? tpl('summary.mcqSkipped') : tpl('summary.mcqNone');
  const tasks = step.taskScore !== undefined ? tpl('summary.tasksScore', { score: String(step.taskScore) }) : tpl('summary.tasksNone');
  return [
    tpl('summary.concepts', { keyPoints: step.lesson.keyPoints.join(' ') }),
    tpl('summary.skills', { skills: step.skills.join(', ') }),
    tpl('summary.assessments', { mcq, tasks }),
    tpl('summary.takeaway', { takeaway: step.lesson.takeaways[0] }),
  ].join('\n\n');
}
