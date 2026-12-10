import type { Step } from '../types';

// Marks per lesson: MCQ out of 5 plus tasks out of 10 = 15.
export function marksOf(step: Step) {
  const mcq = step.mcqScore ?? 0;
  const tasks = step.taskScore ?? 0;
  return { mcq, tasks, total: mcq + tasks, max: 15 };
}

export function calcAge(dob: string): number | null {
  if (!dob) return null;
  const b = new Date(dob);
  if (Number.isNaN(b.getTime())) return null;
  const t = new Date();
  let age = t.getFullYear() - b.getFullYear();
  const m = t.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && t.getDate() < b.getDate())) age--;
  return age;
}
