import { Link, useParams } from 'react-router-dom';
import { ArrowUpRight, Award, Hourglass, Medal, Printer, ShieldCheck } from 'lucide-react';
import { currentAccount, myJourney, myJourneys, useAppState } from '../store';
import { finalTotal, journeyCertificateEligible, journeyMarks, journeyProgress } from '../services/completion';
import { BackLink, Bar, EmptyState, PageHeader, SectionTitle } from '../components/ui';
import { LogoMark } from '../components/Art';

export function Certificates() {
  const state = useAppState();
  const journeys = myJourneys(state);
  const earned = journeys.filter(journeyCertificateEligible);
  const finishedBelowHalf = journeys.filter((j) => journeyProgress(j).pct === 100 && !journeyCertificateEligible(j));
  const inProgress = journeys.filter((j) => journeyProgress(j).pct < 100);

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="Achievements"
        icon={Medal}
        title={<>Your <span className="text-gradient">certificates</span></>}
        description="A certificate is issued for a whole journey: every lesson completed, with total marks above 50%."
        actions={<span className="chip-ember !px-4 !py-2 !text-sm"><Award size={16} />{earned.length} earned</span>}
      />

      {earned.length === 0 ? (
        <EmptyState icon={Award} title="No certificates yet" text="Finish every lesson of a certified journey with more than half the marks to earn one." action={<Link to="/create" className="btn">Start a journey</Link>} />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {earned.map((j, i) => {
            const m = journeyMarks(j);
            return (
              <Link
                key={j.id}
                to={`/certificates/${j.id}`}
                className="rise group relative block overflow-hidden rounded-2xl border border-[#d6b45a]/40 bg-[#fbf7ec] p-1.5 shadow-card transition duration-300 hover:-translate-y-1 hover:shadow-ember"
                style={{ animationDelay: `${i * 60}ms` }}
              >
                <div className="relative h-full rounded-[1.25rem] border border-[#b8912f]/50 p-6 text-[#1b2a4a]">
                  <div aria-hidden="true" className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-[#b8912f]/15" />
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#8a6d2a]">Certificate</span>
                    <span className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-double border-[#b8912f] text-[#b8912f]"><Award size={20} /></span>
                  </div>
                  <div className="mt-6 font-display text-2xl font-semibold leading-tight">{j.topic}</div>
                  <div className="mt-1 text-xs font-semibold text-[#8a6d2a]">{j.difficulty} · Completion 100%</div>
                  <div className="mt-6 flex items-end justify-between text-xs text-[#4a5568]">
                    <span>Total marks {m.total}/{m.max} ({m.pct}%)</span>
                    <ArrowUpRight size={18} className="text-[#b8912f] transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {finishedBelowHalf.length > 0 && (
        <section className="space-y-4">
          <SectionTitle title="Completed, but total marks are 50% or less" icon={ShieldCheck} />
          <div className="grid gap-3 md:grid-cols-2">
            {finishedBelowHalf.map((j) => {
              const m = journeyMarks(j);
              return (
                <Link key={j.id} to={`/journeys/${j.id}`} className="card card-interactive space-y-3 !p-5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="truncate font-semibold text-fg">{j.topic}</span>
                    <span className="shrink-0 text-xs font-semibold text-warning">{m.pct}%</span>
                  </div>
                  <Bar value={m.total} max={m.max} />
                  <div className="text-xs text-fg-subtle">Total marks {m.total}/{m.max} ({m.pct}%)</div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {inProgress.length > 0 && (
        <section className="space-y-4">
          <SectionTitle title="In progress" icon={Hourglass} hint="Keep going: these can still earn a certificate." />
          <div className="grid gap-3 md:grid-cols-2">
            {inProgress.map((j) => {
              const p = journeyProgress(j);
              const m = journeyMarks(j);
              return (
                <Link key={j.id} to={`/journeys/${j.id}`} className="card card-interactive space-y-3 !p-5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="truncate font-semibold text-fg">{j.topic}</span>
                    <span className="shrink-0 text-xs font-semibold text-accent">{p.pct}%</span>
                  </div>
                  <Bar value={p.pct} max={100} />
                  <div className="text-xs text-fg-subtle">Completion {p.pct}% · Marks {m.total}/{m.max}</div>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

export function CertificateView() {
  const { id } = useParams();
  const state = useAppState();
  const acc = currentAccount(state);
  const journey = myJourney(state, id);

  if (!acc || !journey || !journeyCertificateEligible(journey)) {
    return (
      <EmptyState
        icon={Award}
        title="Certificate not available"
        text="It is issued when every lesson of the journey is completed and total marks exceed 50%."
        action={<Link className="btn" to="/certificates">Back to certificates</Link>}
      />
    );
  }

  const m = journeyMarks(journey);
  const latest = Math.max(...journey.steps.map((s) => (s.completedAt ? new Date(s.completedAt).getTime() : 0)));
  const issued = new Date(latest || Date.now());
  const certNo = `MFA-${journey.id.slice(0, 4).toUpperCase()}-${issued.getFullYear()}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BackLink to="/certificates">Back to certificates</BackLink>
        <button className="btn" onClick={() => window.print()}><Printer size={16} />Print / Save as PDF</button>
      </div>

      <div className="relative">
        <div id="print-area" className="pop-in relative overflow-hidden rounded-lg bg-[#fbf7ec] p-3 text-[#1b2a4a] shadow-2xl" style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}>
          <div className="border-[6px] border-double border-[#b8912f] p-5 sm:p-8 md:p-12">
            <div className="border border-[#b8912f]/60 p-5 text-center sm:p-8 md:p-10">
              <div className="flex items-center justify-center gap-3">
                <LogoMark size={34} />
                <span className="text-sm font-bold uppercase tracking-[0.3em] text-[#1b2a4a]">Mind Forge AI Academy</span>
              </div>
              <div className="mt-1 text-xs uppercase tracking-[0.25em] text-[#8a6d2a]">Institute of Applied Learning</div>

              <h1 className="mt-8 text-2xl font-bold uppercase tracking-[0.18em] text-[#1b2a4a] sm:text-4xl">Certificate of Completion</h1>
              <div className="mx-auto mt-3 h-px w-48 bg-[#b8912f]" />

              <p className="mt-8 text-[#4a5568]">This is to certify that</p>
              <p className="mt-3 text-3xl font-semibold text-[#1b2a4a] sm:text-4xl">{acc.name}</p>
              <div className="mx-auto mt-2 h-px w-64 bg-[#1b2a4a]/40 sm:w-80" />

              <p className="mt-6 text-[#4a5568]">has successfully completed every lesson of the learning programme</p>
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

              <div className="mt-8 flex flex-wrap justify-between gap-2 text-xs text-[#4a5568]">
                <span>Date of issue: {issued.toLocaleDateString()}</span>
                <span>Certificate no. {certNo}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
