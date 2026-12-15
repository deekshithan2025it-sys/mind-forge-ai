import type { CurriculumStep } from './curriculum';
import type { DiagramDef } from './diagrams';
import type { OutlineItem } from './outlines';

// Course content (lessons, outlines, diagrams, practice problems and sentence templates).
// It is stored in the database and loaded once after sign-in. Nothing here is written by hand.

export interface TaskTemplate {
  title?: string;
  criteria: string[];
}

export type TemplateValue = string | string[] | TaskTemplate;

// Shape of GET /api/v1/content.
export interface ContentPayload {
  aiSteps: CurriculumStep[];
  outlines: { match: string; flags: string; steps: OutlineItem[] }[];
  genericOutline: OutlineItem[];
  diagrams: Record<string, DiagramDef>;
  pyProblems: string[];
  templates: Record<string, TemplateValue>;
  classifier: Record<string, string[] | Record<string, string[]>>;
}

export interface OutlineRule {
  match: RegExp;
  steps: OutlineItem[];
}

interface Loaded {
  aiSteps: CurriculumStep[];
  outlines: OutlineRule[];
  genericOutline: OutlineItem[];
  diagrams: Record<string, DiagramDef>;
  pyProblems: string[];
  templates: Record<string, TemplateValue>;
  classifier: Record<string, string[] | Record<string, string[]>>;
}

const EMPTY: Loaded = { aiSteps: [], outlines: [], genericOutline: [], diagrams: {}, pyProblems: [], templates: {}, classifier: {} };
let loaded: Loaded = EMPTY;

export function setContent(payload: ContentPayload): void {
  loaded = {
    aiSteps: payload.aiSteps,
    outlines: payload.outlines.map((o) => ({ match: new RegExp(o.match, o.flags), steps: o.steps })),
    genericOutline: payload.genericOutline,
    diagrams: payload.diagrams,
    pyProblems: payload.pyProblems,
    templates: payload.templates,
    classifier: payload.classifier,
  };
}

export function contentLoaded(): boolean {
  return loaded.genericOutline.length > 0 && Object.keys(loaded.templates).length > 0;
}

export const aiSteps = (): CurriculumStep[] => loaded.aiSteps;
export const outlineRules = (): OutlineRule[] => loaded.outlines;
export const genericOutline = (): OutlineItem[] => loaded.genericOutline;
export const diagramDefs = (): Record<string, DiagramDef> => loaded.diagrams;
export const pyProblems = (): string[] => loaded.pyProblems;

// Keyword lists for the topic classifier.
export function classifierList(key: 'skills' | 'objectWords'): string[] {
  const value = loaded.classifier[key];
  if (!Array.isArray(value)) throw new Error(`Missing classifier list: ${key}`);
  return value;
}

export function subjectTracks(): Record<string, string[]> {
  const value = loaded.classifier.subjectTracks;
  if (!value || Array.isArray(value)) throw new Error('Missing classifier subject tracks');
  return value;
}

// Replaces {name} placeholders. A placeholder with no value is left as it is.
function fill(text: string, vars: Record<string, string>): string {
  return text.replace(/\{(\w+)\}/g, (match, key: string) => (key in vars ? vars[key] : match));
}

function template(key: string): TemplateValue {
  const value = loaded.templates[key];
  if (value === undefined) throw new Error(`Missing course template: ${key}`);
  return value;
}

export function tpl(key: string, vars: Record<string, string> = {}): string {
  const value = template(key);
  if (typeof value !== 'string') throw new Error(`Course template ${key} is not text`);
  return fill(value, vars);
}

export function tplList(key: string): string[] {
  const value = template(key);
  if (!Array.isArray(value)) throw new Error(`Course template ${key} is not a list`);
  return value;
}

export function tplTask(key: string, vars: Record<string, string> = {}): { title: string; criteria: string[] } {
  const value = template(key);
  if (typeof value !== 'object' || Array.isArray(value)) throw new Error(`Course template ${key} is not a task`);
  return {
    title: value.title !== undefined ? fill(value.title, vars) : '',
    criteria: value.criteria.map((c) => fill(c, vars)),
  };
}
