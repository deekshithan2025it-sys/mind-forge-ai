// The learner's language (chosen in Settings) for AI answers, generated content and speech.
import { currentTranslationLanguage } from './translator';

export const currentLanguage = currentTranslationLanguage;

// Text for an AI prompt telling the model to answer in the learner's language. Empty for English.
export function replyLanguageRule(language: string = currentLanguage()): string {
  if (language === 'English') return '';
  return `Write your whole answer in ${language}, in its own script, even when the question, the lesson or the sources are in English. Keep code, commands, formulas and the names MindForge AI and Nova as they are; for an important technical term, give the ${language} word and the English term in brackets the first time. If the student explicitly asks for English, use English.`;
}

// Speech voices and speech recognition, by language.
const SPEECH: Record<string, string> = {
  English: 'en-US',
  Tamil: 'ta-IN',
  Hindi: 'hi-IN',
  Malayalam: 'ml-IN',
  Telugu: 'te-IN',
  French: 'fr-FR',
};

export function speechLangFor(language: string = currentLanguage()): string {
  return SPEECH[language] ?? 'en-US';
}

// The language a speech code belongs to: 'ta-IN' -> 'Tamil'. English accents give 'English'.
export function languageOfSpeech(lang: string): string {
  const base = lang.slice(0, 2).toLowerCase();
  return Object.keys(SPEECH).find((l) => SPEECH[l].slice(0, 2) === base) ?? 'English';
}

// Unicode blocks of the Indian scripts offered in Settings.
const SCRIPT: Record<string, RegExp> = {
  Tamil: /[஀-௿]/g,
  Hindi: /[ऀ-ॿ]/g,
  Malayalam: /[ഀ-ൿ]/g,
  Telugu: /[ఀ-౿]/g,
};

// True when a text is already written in the language's own script (so it needs no translation).
// French uses the Latin script like English, so it cannot be told apart this way.
export function inLanguageScript(text: string, language: string): boolean {
  const script = SCRIPT[language];
  if (!script) return false;
  const native = text.match(script)?.length ?? 0;
  const latin = text.match(/[A-Za-z]/g)?.length ?? 0;
  return native > 0 && native >= latin;
}
