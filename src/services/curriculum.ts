import type { Lesson } from '../types';
import { aiSteps } from './content';

// The AI course steps. The content is stored in the database (see content.ts).
export interface CurriculumStep {
  name: string;
  focus: string;
  practice: string;
  objective: string;
  activity: string;
  lesson: Lesson;
}

export function aiCurriculum(): CurriculumStep[] {
  return aiSteps();
}
