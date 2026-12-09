import { Link, useParams } from 'react-router-dom';
import { Award, Printer } from 'lucide-react';
import { currentAccount, myJourneys, useAppState } from '../store';
import { finalTotal, journeyCertificateEligible, journeyMarks, journeyProgress } from '../services/completion';

export function Certificates() {
  const state = useAppState();
  const journeys = myJourneys(state);
  const earned = journeys.filter(journeyCertificateEligible);
  const finishedBelowHalf = journeys.filter((j) => journeyProgress(j).pct === 100 && !journeyCertificateEligible(j));
  const inProgress = journeys.filter((j) => journeyProgress(j).pct < 100);

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-bold text-white">Certificates</h1>
        <p className="mt-1 text-slate-400">A certificate is issued for a whole journey: every lesson completed, with total marks above 50%.</p>
      </header>

      {earned.length === 0 && <div className="card text-sm text-slate-400">No certificates yet.</div>}
      <div className="grid gap-4 md:grid-cols-2">
        {earned.map((j) => (
          <Link key={j.id} to={`/certificates/${j.id}`} className="card flex items-start gap-3 transition hover:border-pink-500/50">
            <Award className="mt-1 shrink-0 text-pink-400" />
            <div>
              <div className="font-medium text-white">{j.topic}</div>
              <div className="text-xs text-pink-300">{j.difficulty}</div>
              <div className="mt-1 text-xs text-slate-400">Total marks {journeyMarks(j).total}/{journeyMarks(j).max} ({journeyMarks(j).pct}%) · Completion 100%</div>
            </div>
          </Link>
        ))}
      </div>

      {finishedBelowHalf.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-white">Completed, but total marks are 50% or less</h2>
          {finishedBelowHalf.map((j) => (
            <Link key={j.id} to={`/journeys/${j.id}`} className="card flex items-center justify-between gap-4 !p-4 transition hover:border-pink-500/50">
              <div className="text-sm text-white">{j.topic}</div>
              <div className="text-right text-xs text-slate-400">Total marks {journeyMarks(j).total}/{journeyMarks(j).max} ({journeyMarks(j).pct}%)</div>
            </Link>
          ))}
        </section>
      )}

      {inProgress.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-white">In progress</h2>
          {inProgress.map((j) => (
            <Link key={j.id} to={`/journeys/${j.id}`} className="card flex items-center justify-between gap-4 !p-4 transition hover:border-pink-500/50">
              <div className="text-sm text-white">{j.topic}</div>
              <div className="text-right text-xs text-slate-400">Completion {journeyProgress(j).pct}% · Marks {journeyMarks(j).total}/{journeyMarks(j).max}</div>
            </Link>
          ))}
        </section>
      )}
    </div>
  );
}

export function CertificateView() {
  const { id } = useParams();
  const state = useAppState();
  const acc = currentAccount(state);
  const journey = state.journeys.find((j) => j.id === id && j.ownerEmail === state.session);

  if (!acc || !journey || !journeyCertificateEligible(journey)) {
    return (
      <p className="text-slate-400">
        Certificate not available. It is issued when every lesson of the journey is completed and total marks exceed 50%.{' '}
        <Link className="text-purple-400" to="/certificates">Back to certificates</Link>
      </p>
    );
  }

  const m = journeyMarks(journey);
  const latest = Math.max(...journey.steps.map((s) => (s.completedAt ? new Date(s.completedAt).getTime() : 0)));
  const issued = new Date(latest || Date.now());
  const certNo = `MFA-${journey.id.slice(0, 4).toUpperCase()}-${issued.getFullYear()}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/certificates" className="btn-ghost">Back to certificates</Link>
        <button className="btn" onClick={() => window.print()}><Printer size={16} />Print / Save as PDF</button>
      </div>

      <div id="print-area" className="bg-[#fbf7ec] p-3 text-[#1b2a4a] shadow-2xl" style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}>
        <div className="border-[6px] border-double border-[#b8912f] p-8 md:p-12">
          <div className="border border-[#b8912f]/60 p-8 text-center md:p-10">
            <div className="flex items-center justify-center gap-3">
              <Award size={34} className="text-[#b8912f]" />
              <span className="text-sm font-bold uppercase tracking-[0.3em] text-[#1b2a4a]">MindForge AI Academy</span>
            </div>
            <div className="mt-1 text-xs uppercase tracking-[0.25em] text-[#8a6d2a]">Institute of Applied Learning</div>

            <h1 className="mt-8 text-4xl font-bold uppercase tracking-[0.18em] text-[#1b2a4a]">Certificate of Completion</h1>
            <div className="mx-auto mt-3 h-px w-48 bg-[#b8912f]" />

            <p className="mt-8 italic text-[#4a5568]">This is to certify that</p>
            <p className="mt-3 text-4xl font-semibold text-[#1b2a4a]">{acc.name}</p>
            <div className="mx-auto mt-2 h-px w-80 bg-[#1b2a4a]/40" />

            <p className="mt-6 italic text-[#4a5568]">has successfully completed every lesson of the learning programme</p>
            <p className="mt-3 text-2xl font-semibold text-[#1b2a4a]">{journey.topic}</p>
            <p className="mt-2 text-[#4a5568]">{journey.difficulty} level · {journey.steps.length} lessons · Completion 100%</p>
            <p className="mt-4 text-[#4a5568]">
              Total marks secured: <span className="font-semibold text-[#1b2a4a]">{m.total} of {m.max} ({m.pct}%)</span>
            </p>

            <p className="mt-2 text-sm text-[#4a5568]">Final assessment: <span className="font-semibold text-[#1b2a4a]">{finalTotal(journey)} of 50</span></p>
            <div className="mx-auto mt-6 grid max-w-xl grid-cols-2 gap-x-6 gap-y-1 text-left text-xs text-[#4a5568]">
              {journey.steps.map((s) => {
                const sm = s.mcqScore !== undefined ? s.mcqScore : 0;
                const sp = s.taskScore !== undefined ? s.taskScore : 0;
                return <div key={s.id}>Lesson {s.number}: {sm + sp}/15</div>;
              })}
            </div>

            <div className="mt-12 flex items-end justify-between gap-6 text-sm">
              <div className="flex-1 text-center"><div className="border-t border-[#1b2a4a] pt-2">Director of Learning</div></div>
              <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full border-4 border-double border-[#b8912f] text-center text-[10px] font-bold uppercase leading-tight tracking-wider text-[#8a6d2a]">
                Verified<br />Seal
              </div>
              <div className="flex-1 text-center"><div className="border-t border-[#1b2a4a] pt-2">Head of Programmes</div></div>
            </div>

            <div className="mt-8 flex justify-between text-xs text-[#4a5568]">
              <span>Date of issue: {issued.toLocaleDateString()}</span>
              <span>Certificate no. {certNo}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
