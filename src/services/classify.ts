import { aiEnabled, askTeacher } from './llm';
import { classifierList, subjectTracks, tpl } from './content';
import type { TaskFormat } from '../types';

// Buckets: skill (Python, Excel) and subject (AI, marketing) earn certificates.
// Objects (laptop, phone) are taught as knowledge tracks with no certificate.
export type Bucket = 'skill' | 'subject' | 'object';
export interface Angle {
  title: string;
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

export function classifyOffline(topic: string): Classification {
  const t = topic.trim().toLowerCase();
  const vars = { topic };
  const skill = classifierList('skills').find((k) => matches(t, k));
  if (skill) {
    return { bucket: 'skill', note: tpl('classify.skill.note', vars), angles: [] };
  }
  const tracks = subjectTracks();
  const subject = Object.keys(tracks).find((k) => matches(t, k));
  if (subject) {
    return {
      bucket: 'subject',
      note: tpl('classify.subject.note', vars),
      angles: tracks[subject].map((title) => ({ title, verifiable: true })),
    };
  }
  if (classifierList('objectWords').some((w) => matches(t, w))) {
    return { bucket: 'object', note: tpl('classify.object.note', vars), angles: [] };
  }
  return {
    bucket: 'subject',
    note: tpl('classify.fallback.note', vars),
    angles: ['classify.fallback.angle.1', 'classify.fallback.angle.2', 'classify.fallback.angle.3'].map((key) => ({ title: tpl(key, vars), verifiable: true })),
  };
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
    angles: parsed.angles.filter((a) => typeof a.title === 'string').map((a) => ({ title: a.title, verifiable: true })),
  };
}

const cache = new Map<string, Classification>();

// Uses the AI when a key is set, and the built-in rules otherwise or if the AI fails.
export async function classifyTopic(topic: string): Promise<Classification> {
  const key = topic.trim().toLowerCase();
  const cached = cache.get(key);
  if (cached) return cached;
  let result = classifyOffline(topic);
  if (aiEnabled()) {
    try {
      result = await classifyWithAI(topic.trim());
    } catch {
      // keep the offline result
    }
  }
  cache.set(key, result);
  return result;
}
