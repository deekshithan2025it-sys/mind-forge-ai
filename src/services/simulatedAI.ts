import { AI_CURRICULUM, type CurriculumStep } from './curriculum';
import { outlineFor } from './outlines';
import { AI_EXTRAS } from './aiTutor';
import type { DiagramId, Faq, Journey, Lesson, LessonTask, Mcq, Step, TaskFormat } from '../types';

// Built-in lesson outline and fallback generator. The AI teacher (aiCurriculum.ts)
// replaces this content when an API key is configured.
export interface Stage {
  name: string;
  focus: string;
  practice: string;
}

export const GENERIC_STAGES: Stage[] = [
  { name: 'Foundations', focus: 'the core definitions and the problem the topic solves', practice: 'write a one-paragraph definition in your own words' },
  { name: 'Core Concepts', focus: 'the main building blocks and how they relate', practice: 'draw a simple diagram linking three building blocks' },
  { name: 'Key Terminology', focus: 'the vocabulary professionals use every day', practice: 'build a glossary of ten terms with examples' },
  { name: 'Tools and Methods', focus: 'the tools and methods used in practice', practice: 'choose one tool and list when you would use it' },
  { name: 'Worked Example', focus: 'a complete example walked through from start to finish', practice: 'rework the example with different inputs' },
  { name: 'Guided Practice', focus: 'applying the method with guidance at each stage', practice: 'follow a checklist and record each decision' },
  { name: 'Applied Scenario', focus: 'using the topic to solve a realistic scenario', practice: 'write a short plan for a realistic situation' },
  { name: 'Analysis and Evaluation', focus: 'judging what works, what fails and why', practice: 'compare two approaches and justify your choice' },
  { name: 'Real-World Project', focus: 'delivering a small end-to-end project', practice: 'produce a deliverable and a short write-up' },
  { name: 'Reflection and Mastery', focus: 'consolidating learning and planning next steps', practice: 'write a reflection on your strongest and weakest areas' },
];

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

export function genericStep(topic: string, s: Stage, description: string): CurriculumStep {
  const ctx = description ? ` In this journey the focus is ${description}.` : '';
  return {
    name: s.name,
    focus: s.focus,
    practice: s.practice,
    objective: `Understand ${s.focus} as it applies to ${topic}.`,
    activity: `Apply ${s.name.toLowerCase()} to ${topic}: ${s.practice}.`,
    lesson: {
      overview: `Welcome to ${s.name}. In this lesson we work through ${s.focus}, building one idea at a time so that every later lesson rests on solid ground.${ctx}`,
      sections: [
        { heading: `What is ${s.name}?`, body: `${topic} can be understood through ${s.focus}. Think of this part as the piece of the puzzle that explains how the whole subject fits together.` },
        { heading: 'Why it matters', body: `Understanding ${s.focus} lets you make informed decisions about ${topic} rather than guessing. Professionals rely on this knowledge when they plan, build and check their work.` },
        { heading: 'How to think about it', body: `Break the idea into small parts, explain each in your own words, and test yourself with one concrete case. A useful habit for this lesson is to ${s.practice} before you move on.` },
      ],
      keyPoints: [`Understand ${s.focus}; later lessons depend on it.`, `Connect each idea in ${topic} to a situation you can observe.`, 'Check your understanding by explaining the idea without notes.'],
      example: `Suppose a small team must apply ${topic} this week. They begin by ${s.practice}, then compare the result with the expected output before moving on.`,
      takeaways: [`${s.name} gives you a working understanding of ${topic}.`, `You should be ready to ${s.practice} in your tasks.`],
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
  const fillers = ['Skipping practice and relying on memory alone', 'Ignoring the foundations of the topic', 'Applying the method without checking results'];
  while (out.length < 3) out.push(fillers[out.length]);
  return out;
}

export function buildMcqs(curriculum: CurriculumStep[], index: number): Mcq[] {
  const c = curriculum[index];
  const others = curriculum.filter((_, i) => i !== index);
  const specs = [
    { question: `Which statement is a key point of the "${c.name}" lesson?`, correct: c.lesson.keyPoints[0], pool: others.flatMap((o) => o.lesson.keyPoints) },
    { question: `Which takeaway does the "${c.name}" lesson support?`, correct: c.lesson.takeaways[0], pool: others.flatMap((o) => o.lesson.takeaways) },
    { question: `What is the main focus of the "${c.name}" lesson?`, correct: c.focus, pool: others.map((o) => o.focus) },
    { question: `Which practical activity fits the "${c.name}" lesson best?`, correct: c.activity, pool: others.map((o) => o.activity) },
    { question: `Which key point deserves the most practice in the "${c.name}" lesson?`, correct: c.lesson.keyPoints[2], pool: others.flatMap((o) => o.lesson.keyPoints) },
  ];
  return specs.map((sp, i) => {
    const options = [sp.correct, ...distractors(sp.pool, sp.correct, index + i)];
    const rotation = (i + index) % 4;
    const rotated = options.map((_, k) => options[(k + rotation) % 4]);
    return {
      question: sp.question,
      options: rotated,
      answer: rotated.indexOf(sp.correct),
      explanation: `Correct. The "${c.name}" lesson teaches this directly. Review its teaching section if you chose another option.`,
    };
  });
}

// Practice problems for Python lessons. Each lesson uses three in rotation.
const PY_PROBLEMS = [
  'Write a function reverse_string(s) that returns the reversed string.',
  'Write a function total(numbers) that returns the sum of a list without using sum().',
  'Write a function count_vowels(text) that returns how many vowels the text contains.',
  'Write a program that prints FizzBuzz for the numbers 1 to 30.',
  'Write a function is_palindrome(word) that returns True when the word reads the same backwards.',
  'Write a function largest(numbers) that returns the largest value without using max().',
  'Write a function word_count(sentence) that returns a dictionary counting each word.',
  'Write a function celsius_to_fahrenheit(c) that returns the temperature in Fahrenheit.',
  'Write a function unique(items) that removes duplicates and keeps the original order.',
  'Write a function fibonacci(n) that returns the first n Fibonacci numbers as a list.',
];

// Three tasks per lesson in the journey's format.
export function templateTasks(name: string, focus: string, practice: string, topic: string, format: TaskFormat, index: number): LessonTask[] {
  if (format === 'code') {
    return [0, 1, 2].map((k) => ({
      title: PY_PROBLEMS[(index * 3 + k) % PY_PROBLEMS.length],
      criteria: ['The code runs without errors', 'It returns the correct result for the examples in the problem'],
      artifact: 'code',
    }));
  }
  if (format === 'screenshot') {
    return [
      { title: `Build a working ${name.toLowerCase()} step for ${topic} and upload a screenshot of the result`, criteria: ['The screenshot shows the working feature', 'The screen is readable and not cropped'], artifact: 'screenshot' },
      { title: `Upload a second screenshot of your ${topic} work showing a different part`, criteria: ['Shows a different part of the work', 'Matches what the lesson describes'], artifact: 'screenshot' },
      { title: `Upload a screenshot that demonstrates ${focus}`, criteria: ['Clearly relates to the lesson focus', 'Shows the result, not only the setup'], artifact: 'screenshot' },
    ];
  }
  return [
    { title: `Choose one practical task related to ${name.toLowerCase()} (for example, cleaning a laptop fan or replacing a battery) and write its steps`, criteria: ['Each step is numbered and specific', 'States the expected result of the task'], artifact: 'text' },
    { title: 'Write a checklist of the preparation and safety steps for the task you chose', criteria: ['Lists at least three preparation steps', 'Mentions one safety or data-protection point'], artifact: 'text' },
    { title: 'Write a short reflection on what you would improve in your steps', criteria: ['Names one concrete improvement', 'Explains why it matters'], artifact: 'text' },
  ];
}

export function templateSource(c: CurriculumStep, topic: string, mcq: Mcq[], format: TaskFormat, index: number): StepSource {
  return {
    name: c.name,
    focus: c.focus,
    objective: c.objective,
    activity: c.activity,
    instructions: ['Read the lesson fully, including the worked example.', 'Complete the tasks and attach your evidence.', 'Answer the MCQ without notes, then review the explanations.'],
    expectedOutput: `Evidence showing ${c.name.toLowerCase()} in ${topic}.`,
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
  const t = journey.topic;
  const first = journey.steps[0].title;
  const middle = journey.steps[Math.floor(journey.steps.length / 2)].title;
  const last = journey.steps[journey.steps.length - 1].title;
  if (format === 'code') {
    return [
      { title: `Write a Python program that combines an idea from "${first}" and "${middle}" to solve a small problem in ${t}`, criteria: ['The program runs without errors', 'It produces the correct output for the example input'], artifact: 'code' },
      { title: 'Write a function that validates a list of records and returns clear error messages for bad entries', criteria: ['Handles empty and invalid input', 'Returns readable error messages'], artifact: 'code' },
      { title: `Write a program that summarises results from a list of records, based on "${last}"`, criteria: ['Calculates the summary correctly', 'Prints the result in a readable form'], artifact: 'code' },
    ];
  }
  if (format === 'screenshot') {
    return [
      { title: `Build a small end-to-end ${t} piece that draws on "${first}" and "${middle}", and upload a screenshot`, criteria: ['The screenshot shows the working result', 'It reflects both lessons'], artifact: 'screenshot' },
      { title: 'Upload a screenshot of a result you checked for correctness, with a one-line note on how you checked it', criteria: ['The screenshot shows a checked result', 'The note explains the check'], artifact: 'screenshot' },
      { title: `Upload a screenshot of a short summary you wrote for a non-expert on "${last}"`, criteria: ['Readable and plain-language', 'Mentions one limitation'], artifact: 'screenshot' },
    ];
  }
  return [
    { title: `Integrate "${first}" and "${middle}" into one short piece of work for ${t}`, criteria: ['Shows how both lessons connect', 'Includes one concrete example'], artifact: 'text' },
    { title: `Write numbered steps for a practical task in ${t} that you choose, and state the expected result`, criteria: ['Each step is specific and correct', 'States the expected result'], artifact: 'text' },
    { title: `Write a summary for a non-expert covering "${last}" and one limitation`, criteria: ['Uses plain language and explains any jargon', 'Names one realistic limitation'], artifact: 'text' },
  ];
}

export function generateSummary(step: Step): string {
  const mcq = step.mcqStatus === 'completed' ? `MCQ score ${step.mcqScore}/5`
    : step.mcqStatus === 'skipped' ? 'MCQ skipped' : 'MCQ not attempted';
  const tasks = step.taskScore !== undefined ? `tasks score ${step.taskScore}/10` : 'tasks not submitted';
  return [
    `Concepts learned: ${step.lesson.keyPoints.join(' ')}`,
    `Skills developed: ${step.skills.join(', ')}`,
    `Assessments: ${mcq}; ${tasks}.`,
    `Key takeaway: ${step.lesson.takeaways[0]}`,
  ].join('\n\n');
}

export function aiReply(question: string, stepTitle: string): string {
  return `Good question about "${question}". For "${stepTitle}", focus on connecting the concept to your tasks. Work through the lesson, then answer the MCQ.`;
}
