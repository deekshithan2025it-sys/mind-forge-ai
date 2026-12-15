import { genericOutline, outlineRules } from './content';

// Lesson outlines matched to the topic, so the steps change with the subject.
// The outlines are stored in the database (see content.ts).
export interface OutlineItem {
  name: string;
  focus: string;
  practice: string;
}

export function outlineFor(topic: string): OutlineItem[] {
  const found = outlineRules().find((o) => o.match.test(topic));
  return found ? found.steps : genericOutline();
}
