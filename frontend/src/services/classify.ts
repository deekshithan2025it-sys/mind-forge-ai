import { askTeacher, llmEnabled } from './llm';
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

const SKILLS = ['python', 'excel', 'photoshop', 'illustrator', 'javascript', 'typescript', 'react', 'sql', 'html', 'css', 'java', 'c++', 'git', 'figma', 'powerpoint', 'word', 'tableau', 'power bi'];

const SUBJECT_TRACKS: Record<string, string[]> = {
  'artificial intelligence': ['Build a chatbot', 'Train an image classifier', 'Predict house prices with regression', 'Build a recommendation engine', 'Sentiment analysis tool for product reviews'],
  ai: ['Build a chatbot', 'Train an image classifier', 'Predict house prices with regression', 'Build a recommendation engine', 'Sentiment analysis tool for product reviews'],
  'machine learning': ['Train an image classifier', 'Predict house prices with regression', 'Customer churn model', 'Spam email filter'],
  marketing: ['Plan a social media campaign', 'Build a landing page funnel', 'Run an SEO audit of a website', 'Write an email marketing sequence'],
  'data science': ['Clean and analyse a public dataset', 'Build a sales dashboard', 'Predict house prices with regression'],
};

const OBJECT_WORDS = ['laptop', 'computer', 'phone', 'printer', 'car', 'bicycle', 'camera', 'television', 'tv', 'fridge', 'router', 'tablet', 'mobile', 'smartphone'];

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
  const skill = SKILLS.find((k) => matches(t, k));
  if (skill) {
    return { bucket: 'skill', note: `${topic} is a practical skill. You can earn a certificate by showing your work.`, angles: [] };
  }
  const subject = Object.keys(SUBJECT_TRACKS).find((k) => matches(t, k));
  if (subject) {
    return {
      bucket: 'subject',
      note: `${topic} is a broad field. Choose one practical track to study and certify.`,
      angles: SUBJECT_TRACKS[subject].map((title) => ({ title, verifiable: true })),
    };
  }
  if (OBJECT_WORDS.some((w) => matches(t, w))) {
    return {
      bucket: 'object',
      note: `${topic} is a physical object, not a practical skill. You can study it as a knowledge track, which does not give a certificate.`,
      angles: [],
    };
  }
  return {
    bucket: 'subject',
    note: `${topic} is treated as a broad subject. Choose a practical track to study.`,
    angles: [`Practical project in ${topic}`, `Case study in ${topic}`, `Hands-on tool exercise in ${topic}`].map((title) => ({ title, verifiable: true })),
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
For "subject", give 4 or 5 specific practical tracks (for example "Build a chatbot"). For "skill" and "object", return an empty angles array.`;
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
  if (llmEnabled) {
    try {
      result = await classifyWithAI(topic.trim());
    } catch {
      // keep the offline result
    }
  }
  cache.set(key, result);
  return result;
}
