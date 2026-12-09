import { Link } from 'react-router-dom';
import { Award, Bell, Bookmark, BookOpen, Plus, Trophy } from 'lucide-react';
import { currentAccount, myJourneys, myStepsWith, useAppState } from '../store';
import { journeyCertificateEligible, journeyCompleted, journeyMarks } from '../services/completion';

const pct = (part: number, whole: number) => (whole === 0 ? 0 : Math.round((part / whole) * 100));

export function Dashboard() {
  const state = useAppState();
  const acc = currentAccount(state);
  const journeys = myJourneys(state);
  const entries = myStepsWith(state);
  const journeysCompleted = journeys.filter(journeyCompleted).length;
  const certificates = journeys.filter(journeyCertificateEligible).length;
  const totalMarks = journeys.reduce((sum, j) => sum + journeyMarks(j).total, 0);
  const bookmarks = entries.filter((e) => e.step.bookmarked).length;
  const reminders = state.reminders.filter((r) => r.ownerEmail === state.session).length;

  const stats = [
    { label: 'Journeys', value: journeys.length, icon: BookOpen },
    { label: 'Total Marks', value: totalMarks, icon: Trophy },
    { label: 'Certificates', value: certificates, icon: Award },
    { label: 'Bookmarks', value: bookmarks, icon: Bookmark },
    { label: 'Reminders', value: reminders, icon: Bell },
  ];

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-bold text-white">Hello, {acc?.name}</h1>
        <p className="mt-1 text-slate-400">Your learning progress, calculated from your own journeys.</p>
      </header>

      <Link to="/create" className="card flex items-center justify-between gap-4 transition hover:border-pink-500/50">
        <div>
          <div className="text-lg font-semibold text-white">Start a new learning journey</div>
          <div className="text-sm text-slate-400">Pick a topic and a level, and get a step-by-step practical path.</div>
        </div>
        <span className="btn shrink-0"><Plus size={16} />New Journey</span>
      </Link>

      <section className="card">
        <div className="flex items-center justify-between text-sm">
          <span>Journeys completed</span>
          <span className="text-lg font-semibold text-white">{journeysCompleted} / {journeys.length}</span>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
          <div className="h-full bg-gradient-to-r from-purple-500 to-pink-500" style={{ width: `${pct(journeysCompleted, journeys.length)}%` }} />
        </div>
      </section>

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {stats.map(({ label, value, icon: Icon }) => (
          <div key={label} className="card !p-5">
            <Icon size={18} className="text-purple-400" />
            <div className="mt-3 text-2xl font-bold text-white">{value}</div>
            <div className="text-xs text-slate-400">{label}</div>
          </div>
        ))}
      </section>
    </div>
  );
}
