import type { InterviewCategory, InterviewConfig, InterviewDifficulty, InterviewRole } from '../../types';

// Turns the setup form into a validated interview config. Pure logic, no UI.
// "Others" choices are matched to the nearest question bank by keyword. When nothing
// matches, the fallback is named in config.notes so it is never silent.

export const MAX_QUESTIONS = 15;     // the largest number the question banks can fill
export const MAX_TEXT_LENGTH = 40;

export type CategoryChoice = InterviewCategory | 'other';
export type DifficultyChoice = InterviewDifficulty | 'other';
export type RoleChoice = InterviewRole | 'other';
export type CountChoice = '5' | '10' | '15' | 'other';

export interface SetupForm {
  category: CategoryChoice;
  customCategory: string;
  difficulty: DifficultyChoice;
  customDifficulty: string;
  role: RoleChoice;
  customRole: string;
  count: CountChoice;
  customCount: string;
}

export const DEFAULT_SETUP: SetupForm = {
  category: 'technical',
  customCategory: '',
  difficulty: 'beginner',
  customDifficulty: '',
  role: 'python',
  customRole: '',
  count: '5',
  customCount: '',
};

export type SetupErrors = Partial<Record<'customCategory' | 'customDifficulty' | 'customRole' | 'customCount', string>>;
export type SetupResult = { ok: true; config: InterviewConfig } | { ok: false; errors: SetupErrors };

// Job role is hidden for General Interview, since no specific role is needed.
export const roleIsNeeded = (form: SetupForm) => form.category !== 'general';

interface Matcher<V> {
  value: V;
  pattern: RegExp;
}

const CATEGORY_MATCHES: Matcher<InterviewCategory>[] = [
  { value: 'technical', pattern: /\b(tech|technical|coding|programming|engineering|software|system design)\b/i },
  { value: 'hr', pattern: /\b(hr|human resources?|culture|personality|motivation|salary)\b/i },
  { value: 'behavioral', pattern: /\b(behaviou?ral|situational|experience|soft skills?|teamwork|leadership|conflict)\b/i },
  { value: 'general', pattern: /\b(general|overview|introduction|everyday)\b/i },
];

// Order matters: "full stack" must be checked before "frontend" and "backend".
const ROLE_MATCHES: Matcher<InterviewRole>[] = [
  { value: 'fullstack', pattern: /full[\s-]?stack/i },
  { value: 'frontend', pattern: /front[\s-]?end|react|angular|vue/i },
  { value: 'backend', pattern: /back[\s-]?end|server[\s-]?side/i },
  { value: 'python', pattern: /\bpython\b/i },
  { value: 'java', pattern: /\bjava\b/i },
  { value: 'aiml', pattern: /\b(ai|ml|machine learning|deep learning)\b/i },
  { value: 'data', pattern: /data analy|\banalyst\b|\bsql\b|power bi|tableau/i },
];

const LEVEL_MATCHES: Matcher<InterviewDifficulty>[] = [
  { value: 'beginner', pattern: /\b(easy|basic|beginner|junior|entry|starter|fresher|foundation)\b/i },
  { value: 'intermediate', pattern: /\b(medium|moderate|intermediate|mid|middle|standard)\b/i },
  { value: 'advanced', pattern: /\b(hard|difficult|advanced|expert|senior|challenging)\b/i },
];

const firstMatch = <V>(text: string, table: Matcher<V>[]): V | undefined => table.find((row) => row.pattern.test(text))?.value;

export function resolveSetup(form: SetupForm): SetupResult {
  const errors: SetupErrors = {};
  const notes: string[] = [];
  const customCategory = form.customCategory.trim();
  const customRole = form.customRole.trim();
  const customDifficulty = form.customDifficulty.trim();

  // Interview type
  let category: InterviewCategory;
  let categoryLabel: string | undefined;
  if (form.category === 'other') {
    if (!customCategory) errors.customCategory = 'Enter the interview type.';
    else if (customCategory.length > MAX_TEXT_LENGTH) errors.customCategory = `Keep it to ${MAX_TEXT_LENGTH} characters or fewer.`;
    const matched = firstMatch(customCategory, CATEGORY_MATCHES);
    category = matched ?? 'general';
    categoryLabel = customCategory;
    if (customCategory && !matched) notes.push(`No question bank matches "${customCategory}", so general questions are used instead.`);
  } else {
    category = form.category;
  }

  // Job role: hidden for general interviews. Optional for custom interview types.
  let role: InterviewRole | null = null;
  let roleLabel: string | null = null;
  if (category !== 'general') {
    if (form.role !== 'other') {
      role = form.role;
    } else if (customRole) {
      if (customRole.length > MAX_TEXT_LENGTH) errors.customRole = `Keep it to ${MAX_TEXT_LENGTH} characters or fewer.`;
      roleLabel = customRole;
      role = firstMatch(customRole, ROLE_MATCHES) ?? null;
      if (!role && category === 'technical') notes.push(`No role-specific questions match "${customRole}", so general technical questions are used instead.`);
    } else if (form.category !== 'other') {
      errors.customRole = 'Enter the job role.';
    }
    if (category === 'technical' && !role && !roleLabel) notes.push('No job role was given, so general technical questions are used.');
  }

  // Difficulty level
  let difficulty: InterviewDifficulty;
  let difficultyLabel: string | undefined;
  if (form.difficulty === 'other') {
    if (!customDifficulty) errors.customDifficulty = 'Enter the difficulty level.';
    else if (customDifficulty.length > MAX_TEXT_LENGTH) errors.customDifficulty = `Keep it to ${MAX_TEXT_LENGTH} characters or fewer.`;
    const matched = firstMatch(customDifficulty, LEVEL_MATCHES);
    difficulty = matched ?? 'intermediate';
    difficultyLabel = customDifficulty;
    if (customDifficulty && !matched) notes.push(`"${customDifficulty}" is not a known level, so intermediate questions are used instead.`);
  } else {
    difficulty = form.difficulty;
  }

  // Number of questions
  let count: number;
  if (form.count === 'other') {
    const raw = form.customCount.trim();
    count = Number(raw);
    if (!/^\d+$/.test(raw) || count < 1 || count > MAX_QUESTIONS) errors.customCount = `Enter a whole number from 1 to ${MAX_QUESTIONS}.`;
  } else {
    count = Number(form.count);
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    config: {
      category,
      ...(categoryLabel ? { categoryLabel } : {}),
      difficulty,
      ...(difficultyLabel ? { difficultyLabel } : {}),
      role,
      roleLabel,
      count,
      notes,
    },
  };
}
