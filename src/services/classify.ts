import { aiEnabled, askTeacher } from './llm';
import { classifierList, subjectTracks, tpl } from './content';
import { currentTranslationLanguage, translationOf, translationReady } from './translator';
import type { TaskFormat } from '../types';

// Buckets: skill (Python, Excel) and subject (AI, marketing) earn certificates.
// Objects (laptop, phone) are taught as knowledge tracks with no certificate.
export type Bucket = 'skill' | 'subject' | 'object';
export interface Angle {
  /** The stream in English: used to compare streams and to choose the task format. */
  title: string;
  /** The stream as shown to the learner, in the chosen language (the English title if not translated). */
  label: string;
  verifiable: boolean;
}
export interface Classification {
  bucket: Bucket;
  note: string;
  angles: Angle[];
}


const matches = (text: string, word: string) =>
  new RegExp(`(^|\\s)${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|\\s)`).test(text);

// Decides the task format for a topic. Skills use code or screenshots,
// subjects use app screenshots, and objects use written steps.
export function taskFormatFor(topic: string, bucket: Bucket, track?: string): TaskFormat {
  if (bucket === 'object') return 'text';
  if (bucket === 'subject') {
    // A track that builds something is evidenced by a screenshot; a study track is written.
    return /\b(build|app|chatbot|dashboard|website|classifier|engine|tool|model|predict|train)\b/i.test(track ?? '') ? 'screenshot' : 'text';
  }
  const t = topic.toLowerCase();
  if (/\b(python|javascript|typescript|java|c\+\+|sql|html|css|react|git)\b/.test(t)) return 'code';
  return 'screenshot';
}

// The topic is put in as a number while a sentence such as "{0} is a practical skill..." is looked up,
// because the translation files fill only numbers into a sentence; the topic is put back after.
const SLOT = '73190';

// A built-in sentence about the topic, in the chosen language when the translation file has it.
function message(key: string, topic: string, lang: string): string {
  const english = tpl(key, { topic });
  if (lang === 'English') return english;
  const found = translationOf(tpl(key, { topic: SLOT }), lang);
  return found === undefined ? english : found.split(SLOT).join(topic);
}

// A built-in stream, shown in the chosen language when the translation file has it.
function builtInAngle(title: string, lang: string): Angle {
  return { title, label: (lang === 'English' ? undefined : translationOf(title, lang)) ?? title, verifiable: true };
}

// The built-in result for a topic of a known kind: its note and, for a subject, its streams.
function forBucket(topic: string, bucket: Bucket, lang = 'English'): Classification {
  const t = topic.trim().toLowerCase();
  if (bucket === 'skill') return { bucket, note: message('classify.skill.note', topic, lang), angles: [] };
  if (bucket === 'object') return { bucket, note: message('classify.object.note', topic, lang), angles: [] };
  const tracks = subjectTracks();
  const subject = Object.keys(tracks).find((k) => matches(t, k));
  if (subject) return { bucket, note: message('classify.subject.note', topic, lang), angles: tracks[subject].map((title) => builtInAngle(title, lang)) };
  return {
    bucket,
    note: message('classify.fallback.note', topic, lang),
    angles: ['classify.fallback.angle.1', 'classify.fallback.angle.2', 'classify.fallback.angle.3'].map((key) => ({
      title: tpl(key, { topic }),
      label: message(key, topic, lang),
      verifiable: true,
    })),
  };
}

function kindOf(topic: string): Bucket {
  const t = topic.trim().toLowerCase();
  if (classifierList('skills').some((k) => matches(t, k))) return 'skill';
  if (Object.keys(subjectTracks()).some((k) => matches(t, k))) return 'subject';
  if (classifierList('objectWords').some((w) => matches(t, w))) return 'object';
  return 'subject';
}

export function classifyOffline(topic: string, lang = 'English'): Classification {
  return forBucket(topic, kindOf(topic), lang);
}

async function classifyWithAI(topic: string): Promise<Classification> {
  const prompt = `Topic: "${topic}"
Can a learner produce verifiable practical output for this topic (code, a screenshot of a built thing, or written steps a reviewer can check)?
Classify it as one of:
- "skill": a practical skill such as Python, Excel or Photoshop
- "subject": a broad field such as artificial intelligence or marketing, with practical tracks
- "object": a physical or non-practical thing such as a laptop or a phone, taught as knowledge only
Return JSON only: {"bucket": "skill|subject|object", "note": "one short sentence for the learner", "angles": [{"title": "..."}]}
For "subject", give 4 or 5 specific practical tracks (for example "Build a chatbot"), each title at most 60 characters. For "skill" and "object", return an empty angles array.`;
  const raw = await askTeacher('You classify learning topics for a practical course platform. Respond with valid JSON only.', [{ role: 'user', content: prompt }], 500);
  const parsed = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1)) as { bucket: Bucket; note: string; angles: { title: string }[] };
  if (!['skill', 'subject', 'object'].includes(parsed.bucket) || typeof parsed.note !== 'string' || !Array.isArray(parsed.angles)) {
    throw new Error('invalid classification');
  }
  return {
    bucket: parsed.bucket,
    note: parsed.note,
    angles: parsed.angles.filter((a) => typeof a.title === 'string').map((a) => ({ title: a.title, label: a.title, verifiable: true })),
  };
}

const cache = new Map<string, Classification>();

// Uses the AI when a key is set, and the built-in rules otherwise or if the AI fails.
// In another interface language the AI only decides the kind of topic (skill, subject or object);
// the note and the streams are then the built-in ones, shown from the translation files. The AI is
// never used to translate.
export async function classifyTopic(topic: string): Promise<Classification> {
  const lang = currentTranslationLanguage();
  const text = topic.trim();
  const key = `${lang}:${text.toLowerCase()}`;
  const cached = cache.get(key);
  if (cached) return cached;
  if (lang !== 'English') await translationReady(lang).catch(() => undefined);
  let bucket = kindOf(text);
  let result: Classification | null = null;
  if (aiEnabled()) {
    try {
      const ai = await classifyWithAI(text);
      if (lang === 'English') result = ai;
      else bucket = ai.bucket;
    } catch {
      // keep the built-in result
    }
  }
  result ??= forBucket(text, bucket, lang);
  cache.set(key, result);
  return result;
}
