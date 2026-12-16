import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, Sparkles } from 'lucide-react';
import { currentSession, setState } from '../store';
import { ApiError } from '../services/api';
import { createRemoteJourney } from '../services/sync';
import { classifyTopic, taskFormatFor, type Classification } from '../services/classify';
import { generateJourney } from '../services/simulatedAI';
import { generateJourneyAI } from '../services/aiCurriculum';
import { aiEnabled } from '../services/llm';

const BUCKET_TITLE = { skill: 'Practical skill', subject: 'Broad subject', object: 'Physical object (knowledge track)' };

export function CreateJourney() {
  const nav = useNavigate();
  const [topic, setTopic] = useState('');
  const [description, setDescription] = useState('');
  const [difficulty, setDifficulty] = useState('Beginner');
  const [result, setResult] = useState<Classification | null>(null);
  const [choice, setChoice] = useState('');
  const [checking, setChecking] = useState(false);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');

  async function check(e: FormEvent) {
    e.preventDefault();
    if (topic.trim().length < 2) return setError('Enter a topic with at least 2 characters.');
    setError('');
    setChecking(true);
    try {
      const c = await classifyTopic(topic.trim());
      setResult(c);
      setChoice(c.angles[0]?.title ?? '');
    } catch {
      setError('Could not check this topic. Please try again.');
    } finally {
      setChecking(false);
    }
  }

  async function create(track: string, certified: boolean) {
    if (!result) return;
    setLoading(true);
    setError('');
    try {
      const subject = topic.trim();
      const format = taskFormatFor(subject, result.bucket, track);
      const d = description.trim() || (track !== subject ? `Part of ${subject}` : '');
      const journey = aiEnabled()
        ? await generateJourneyAI(track, d, difficulty, format, subject, (n) => setProgress(`Writing lesson ${n} of 10 with the AI teacher...`))
        : generateJourney(track, d, difficulty, format, subject);
      const bucket = result.bucket;
      const local = { ...journey, ownerEmail: currentSession() ?? '', bucket, track, certified, taskFormat: format };
      // Save to the backend first, so the journey uses the id the server assigns.
      const saved = await createRemoteJourney(local);
      setState((s) => ({ ...s, journeys: [saved, ...s.journeys] }));
      nav(`/journeys/${saved.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? `Could not save the journey. ${err.message}` : 'Could not create the journey. Please try again.');
    } finally {
      setLoading(false);
      setProgress('');
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-fg">Create Learning Journey</h1>
        <p className="mt-1 text-fg-muted">Practical skills and tracks earn certificates. Physical objects are taught as knowledge tracks.</p>
      </header>

      {!result && (
        <form onSubmit={check} className="card max-w-2xl space-y-5">
          <div>
            <label className="mb-1 block text-sm text-fg-muted">Topic</label>
            <input className="input" placeholder="e.g. Python, Artificial Intelligence, Laptop" value={topic} onChange={(e) => setTopic(e.target.value)} />
          </div>
          {error && <p className="text-sm text-danger">{error}</p>}
          <button type="submit" className="btn" disabled={checking}>
            {checking ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
            {checking ? 'Checking topic...' : 'Check topic'}
          </button>
        </form>
      )}

      {result && (
        <div className="card max-w-2xl space-y-5">
          <div>
            <div className="text-xs uppercase tracking-wider text-accent">{BUCKET_TITLE[result.bucket]}</div>
            <div className="mt-1 text-lg font-semibold text-fg">{topic.trim()}</div>
            <p className="mt-2 text-sm text-fg-muted">{result.note}</p>
          </div>

          {result.bucket === 'skill' && (
            <div className="flex flex-wrap gap-3">
              <button className="btn" disabled={loading} onClick={() => create(topic.trim(), true)}>
              {loading ? progress || 'Creating journey...' : 'Start certified journey'}
            </button>
              <button className="btn-ghost" disabled={loading} onClick={() => create(topic.trim(), false)}>Start knowledge track (no certificate)</button>
            </div>
          )}

          {result.bucket === 'subject' && (
            <>
              <div className="space-y-2">
                <div className="text-sm text-fg-muted">Choose a practical track (each track earns its own certificate):</div>
                {result.angles.map((a) => (
                  <label key={a.title} className="flex cursor-pointer items-center gap-3 rounded-xl border border-line p-3 hover:bg-surface-2">
                    <input type="radio" name="track" checked={choice === a.title} onChange={() => setChoice(a.title)} />
                    <span className="text-sm text-fg">{a.title}</span>
                  </label>
                ))}
              </div>
              <button className="btn" disabled={loading || !choice} onClick={() => create(choice, true)}>
                {loading ? progress || 'Creating journey...' : 'Start certified track'}
              </button>
              <button className="btn-ghost" disabled={loading || !choice} onClick={() => create(choice, false)}>Start knowledge track (no certificate)</button>
            </>
          )}

          {result.bucket === 'object' && (
            <button className="btn-ghost" disabled={loading} onClick={() => create(topic.trim(), false)}>
              {loading ? progress || 'Creating journey...' : 'Start knowledge track (no certificate)'}
            </button>
          )}

          <div className="space-y-3 border-t border-line pt-4">
            <label className="block text-sm text-fg-muted">Description (optional)</label>
            <textarea className="input min-h-20" placeholder="What do you want to focus on?" value={description} onChange={(e) => setDescription(e.target.value)} />
            <label className="block text-sm text-fg-muted">Difficulty</label>
            <select className="input max-w-xs" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
              <option>Beginner</option>
              <option>Intermediate</option>
              <option>Advanced</option>
            </select>
            <p className="text-xs text-fg-subtle">
              {aiEnabled() ? 'The AI teacher writes the lessons and marks your tasks.' : 'AI is not set up on the server, so lessons use the built-in outline and tasks cannot be marked.'}
            </p>
          </div>
          {error && <p className="text-sm text-danger">{error}</p>}
          <button className="btn-ghost" onClick={() => { setResult(null); setChoice(''); }}>Change topic</button>
        </div>
      )}
    </div>
  );
}
