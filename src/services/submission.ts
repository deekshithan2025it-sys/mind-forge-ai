// Task evidence: typed text or code plus attached files (screenshots, PDFs, Word and text files).
// It is stored as one string per task, as before. A submission with attachments is saved as JSON
// after a prefix; older submissions (plain text, code, or a screenshot data URL) still read correctly.
import { api } from './api';
import { fileToCompressedDataUrl } from './image';
import type { TaskFormat } from '../types';

export interface Attachment {
  name: string;
  kind: 'image' | 'document';
  // Images: the picture as a JPEG data URL.
  dataUrl?: string;
  // Documents: the text read from the file, and pictures found inside it.
  text?: string;
  images?: string[];
  truncated?: boolean;
}

export interface TaskSubmission {
  text: string;
  attachments: Attachment[];
}

const PREFIX = 'mindforge-submission:v1:';
export const MAX_ATTACHMENTS = 4;
export const MAX_FILE_MB = 10;
export const ACCEPTED_FILES = '.pdf,.docx,.txt,.md,.csv,.json,.py,.js,.ts,.java,.sql,.html,.css,.ipynb,image/png,image/jpeg,image/webp';
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

export const emptySubmission = (): TaskSubmission => ({ text: '', attachments: [] });

export function encodeSubmission(s: TaskSubmission): string {
  // Plain text stays plain, so simple submissions look the same as before.
  return s.attachments.length === 0 ? s.text : PREFIX + JSON.stringify(s);
}

export function decodeSubmission(note: string | undefined, format: TaskFormat): TaskSubmission {
  if (!note) return emptySubmission();
  if (note.startsWith(PREFIX)) {
    try {
      const parsed = JSON.parse(note.slice(PREFIX.length)) as Partial<TaskSubmission>;
      return { text: typeof parsed.text === 'string' ? parsed.text : '', attachments: Array.isArray(parsed.attachments) ? parsed.attachments : [] };
    } catch {
      return emptySubmission();
    }
  }
  // Older screenshot tasks stored the picture itself.
  if (format === 'screenshot' && note.startsWith('data:image/')) {
    return { text: '', attachments: [{ name: 'Screenshot', kind: 'image', dataUrl: note }] };
  }
  return { text: note, attachments: [] };
}

export function hasEvidence(s: TaskSubmission): boolean {
  return s.text.trim().length > 0 || s.attachments.length > 0;
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error(`Could not read ${file.name}.`));
    reader.readAsDataURL(file);
  });
}

// Turns an uploaded file into an attachment: pictures are resized here, documents are read by the server.
export async function readAttachment(file: File): Promise<Attachment> {
  if (file.size > MAX_FILE_MB * 1024 * 1024) throw new Error(`${file.name} is larger than ${MAX_FILE_MB} MB.`);
  if (IMAGE_TYPES.includes(file.type)) {
    return { name: file.name, kind: 'image', dataUrl: await fileToCompressedDataUrl(file) };
  }
  const result = await api.extractDocument({ name: file.name, data: await readAsDataUrl(file) });
  return { name: file.name, kind: 'document', text: result.text, images: result.images, truncated: result.truncated };
}

// All pictures in a submission: uploaded images and pictures found inside documents.
export function submissionImages(s: TaskSubmission): { label: string; dataUrl: string }[] {
  return s.attachments.flatMap((a) =>
    a.kind === 'image' && a.dataUrl
      ? [{ label: a.name, dataUrl: a.dataUrl }]
      : (a.images ?? []).map((url, i) => ({ label: `${a.name}, picture ${i + 1}`, dataUrl: url })),
  );
}
