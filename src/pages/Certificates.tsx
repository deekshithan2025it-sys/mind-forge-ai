import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowUpRight, Award, Hourglass, Medal, Printer, ShieldCheck } from 'lucide-react';
import { currentAccount, myJourney, myJourneys, useAppState } from '../store';
import { CERTIFICATE_THRESHOLD, journeyCertificateEligible, journeyMarks, journeyProgress } from '../services/completion';
import { api } from '../services/api';
import { BackLink, Bar, EmptyState, PageHeader, SectionTitle } from '../components/ui';
import { PAGE_L, PAGE_R, SPARK } from '../components/Art';
import type { CertificateInfo, Journey } from '../types';

/* ------------------------------------------------------------------------------------------------
 * The grade and eligibility shown here always come from the backend (GET /journeys, the
 * `certificate` field calculated in app/services/certificates.py), fetched fresh when the page
 * opens, so the page, the certificate and the PDF can never disagree.
 * ---------------------------------------------------------------------------------------------- */

type ServerCertificates = { status: 'loading' } | { status: 'error' } | { status: 'ready'; byId: Map<string, CertificateInfo> };

function useServerCertificates(): ServerCertificates {
  const [state, setState] = useState<ServerCertificates>({ status: 'loading' });
  useEffect(() => {
    let alive = true;
    api
      .listJourneys()
      .then((list) => {
        const byId = new Map<string, CertificateInfo>();
        for (const j of list) if (j.certificate) byId.set(j.id, j.certificate);
        if (alive) setState({ status: 'ready', byId });
      })
      .catch(() => {
        if (alive) setState({ status: 'error' });
      });
    return () => {
      alive = false;
    };
  }, []);
  return state;
}

function certificateNumber(journey: Journey, issued: Date) {
  return `MFA-${journey.id.slice(0, 4).toUpperCase()}-${issued.getFullYear()}`;
}

function issueDate(journey: Journey) {
  const latest = Math.max(...journey.steps.map((s) => (s.completedAt ? new Date(s.completedAt).getTime() : 0)));
  return new Date(latest || Date.now());
}

// One sentence pattern with numbers only, so the translation files can match it.
const CERTIFICATE_RULE = `A certificate is issued for a whole certified journey: every lesson completed, with at least ${CERTIFICATE_THRESHOLD}% of the total marks. Grades: O (Outstanding) 95%+, A+ 90%+, A 80%+, B 70%+, C 60%+, D ${CERTIFICATE_THRESHOLD}%+.`;

export function Certificates() {
  const state = useAppState();
  const server = useServerCertificates();
  const journeys = myJourneys(state);
  const info = (j: Journey) => (server.status === 'ready' ? server.byId.get(j.id) : undefined);
  // Eligibility from the backend once loaded; until then the identical local rule avoids a flash.
  const eligible = (j: Journey) => info(j)?.eligible ?? journeyCertificateEligible(j);
  const earned = journeys.filter(eligible);
  const finishedBelow = journeys.filter((j) => journeyProgress(j).pct === 100 && j.certified !== false && !eligible(j));
  const inProgress = journeys.filter((j) => journeyProgress(j).pct < 100);

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="Achievements"
        icon={Medal}
        title={<>Your <span className="text-gradient">certificates</span></>}
        description={CERTIFICATE_RULE}
        actions={<span className="chip-accent !px-4 !py-2 !text-sm"><Award size={16} />{earned.length} earned</span>}
      />

      {server.status === 'error' && (
        <p className="notice-warning" role="alert"><AlertTriangle size={16} className="mt-0.5 shrink-0" />Could not load grades from the server. Refresh the page to try again.</p>
      )}

      {earned.length === 0 ? (
        <EmptyState icon={Award} title="No certificates yet" text={`Finish every lesson of a certified journey with at least ${CERTIFICATE_THRESHOLD}% of the marks to earn one.`} action={<Link to="/create" className="btn">Start a journey</Link>} />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {earned.map((j, i) => {
            const grade = info(j)?.grade;
            return (
              <Link
                key={j.id}
                to={`/certificates/${j.id}`}
                className="rise group relative block overflow-hidden rounded-2xl border border-[#155EEF]/20 bg-white shadow-card transition duration-200 hover:-translate-y-0.5 hover:shadow-lift"
                style={{ animationDelay: `${i * 60}ms` }}
              >
                <svg aria-hidden="true" className="absolute left-0 top-0 h-24 w-28" viewBox="0 0 112 96">
                  <polygon points="0,0 112,0 0,80" fill="#102B50" />
                  <polygon points="0,0 70,0 0,96" fill="#155EEF" opacity="0.92" />
                  <polygon points="0,100 74,0 80,0 0,108" fill="#06B6D4" />
                </svg>
                <div className="relative flex h-full flex-col p-6 pl-8 pt-24 text-[#102B50]">
                  <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#64748B]">Certificate of completion</span>
                  <div className="mt-1.5 font-display text-xl font-bold leading-tight">{j.topic}</div>
                  <div className="mt-1 text-xs font-medium text-[#64748B]">{j.difficulty} · {`${j.steps.length} lessons · Completion 100%`}</div>
                  <div className="mt-5 flex items-end justify-between">
                    <span className="inline-flex items-center gap-2 rounded-lg bg-[#102B50] px-3 py-1.5 text-white">
                      <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#67E8F9]">Grade</span>
                      <span className="font-display text-base font-extrabold">{grade ?? '…'}</span>
                    </span>
                    <ArrowUpRight size={18} className="text-[#155EEF] transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {finishedBelow.length > 0 && (
        <section className="space-y-4">
          <SectionTitle title={`Completed, but below the ${CERTIFICATE_THRESHOLD}% certificate threshold`} icon={ShieldCheck} />
          <div className="grid gap-3 md:grid-cols-2">
            {finishedBelow.map((j) => {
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

/* ------------------------------------------------------------------------------------------------
 * The certificate document: a fixed A4-landscape canvas (1122 x 793 CSS px = 297 x 210 mm), so the
 * on-screen preview (scaled to fit) and the printed PDF (scale 1) are the same layout.
 * ---------------------------------------------------------------------------------------------- */

const W = 1122;
const H = 793;
const C = { navy: '#102B50', royal: '#155EEF', bright: '#2563EB', cyan: '#06B6D4', light: '#EFF6FF', grey: '#64748B' };
const SERIF = '"Playfair Display", Georgia, "Times New Roman", serif';
const SANS = '"Plus Jakarta Sans", Inter, "Segoe UI", Arial, sans-serif';

// Playfair Display is used only on the certificate, so it is loaded only here.
function useCertificateFont() {
  useEffect(() => {
    const id = 'certificate-font';
    if (document.getElementById(id)) return;
    const link = document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700&display=swap';
    document.head.appendChild(link);
  }, []);
}

function Corners() {
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', inset: 0 }} aria-hidden="true">
      <rect width={W} height={H} fill="#FFFFFF" />
      {/* Faint light-blue wash in the centre for depth */}
      <ellipse cx={W / 2} cy={H / 2 + 20} rx="430" ry="280" fill={C.light} opacity="0.55" />
      {/* Large corner layers: top-left, mirrored to bottom-right */}
      {[0, 180].map((rot) => (
        <g key={rot} transform={`rotate(${rot} ${W / 2} ${H / 2})`}>
          <polygon points="0,0 430,0 0,300" fill={C.light} />
          <polygon points="0,0 330,0 0,230" fill={C.navy} />
          <polygon points="0,0 205,0 0,335" fill={C.royal} opacity="0.93" />
          <polygon points="0,352 218,0 234,0 0,380" fill={C.cyan} />
          <polygon points="0,0 112,0 0,112" fill={C.bright} />
          <polygon points="250,0 262,0 150,182 138,182" fill={C.cyan} opacity="0.35" />
        </g>
      ))}
      {/* Small accents: top-right, mirrored to bottom-left */}
      {[0, 180].map((rot) => (
        <g key={`s${rot}`} transform={`rotate(${rot} ${W / 2} ${H / 2})`}>
          <polygon points={`${W},0 ${W},130 ${W - 130},0`} fill={C.light} />
          <polygon points={`${W},0 ${W},74 ${W - 74},0`} fill={C.cyan} opacity="0.85" />
          <polygon points={`${W},0 ${W},38 ${W - 38},0`} fill={C.navy} />
        </g>
      ))}
      {/* Double border */}
      <rect x="30" y="30" width={W - 60} height={H - 60} fill="none" stroke={C.navy} strokeWidth="1.6" />
      <rect x="38" y="38" width={W - 76} height={H - 76} fill="none" stroke={C.cyan} strokeWidth="0.8" opacity="0.8" />
    </svg>
  );
}

function BrandIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <rect width="40" height="40" rx="10" fill={C.royal} />
      <g transform="translate(5.6 6.2) scale(0.72)">
        <path d={PAGE_L} fill="#fff" />
        <path d={PAGE_R} fill="#fff" opacity="0.72" />
        <path d={SPARK} fill="#FDBA4D" />
      </g>
    </svg>
  );
}

/** Academy seal. It carries the certificate number; it is not a substitute for online verification. */
function Seal({ certNo }: { certNo: string }) {
  return (
    <svg width="128" height="128" viewBox="0 0 128 128" aria-hidden="true" data-no-translate>
      <defs>
        <path id="seal-ring" d="M64,64 m-47,0 a47,47 0 1,1 94,0 a47,47 0 1,1 -94,0" />
      </defs>
      <circle cx="64" cy="64" r="62" fill="#fff" stroke={C.royal} strokeWidth="2" />
      <circle cx="64" cy="64" r="56" fill={C.navy} />
      <circle cx="64" cy="64" r="38" fill="none" stroke={C.cyan} strokeWidth="1" strokeDasharray="2 3" />
      <text fill="#E0F2FE" fontFamily={SANS} fontSize="8.6" fontWeight="700" letterSpacing="2.2">
        <textPath href="#seal-ring" startOffset="0">MIND FORGE AI ACADEMY • {certNo} •</textPath>
      </text>
      <g transform="translate(44 40)">
        <path d={PAGE_L} fill="#fff" />
        <path d={PAGE_R} fill="#fff" opacity="0.72" />
        <path d={SPARK} fill={C.cyan} />
      </g>
      <text x="64" y="86" textAnchor="middle" fill={C.cyan} fontFamily={SANS} fontSize="7" fontWeight="800" letterSpacing="1.6">OFFICIAL SEAL</text>
    </svg>
  );
}

function fit(text: string, base: number, steps: [number, number][]) {
  for (const [len, size] of steps) if (text.length > len) return size;
  return base;
}

function CertificateDocument({ name, journey, grade, issued, certNo }: { name: string; journey: Journey; grade: string; issued: Date; certNo: string }) {
  const nameSize = fit(name, 56, [[34, 38], [26, 46]]);
  // The course language is the one recorded with the journey when it was created, never the
  // interface language. Older journeys have none, so only the course name is shown.
  const lang = journey.language;
  const topicSize = fit(lang ? `${journey.topic} (${lang})` : journey.topic, 28, [[60, 18], [40, 22]]);
  const detail = (label: string, value: string) => (
    <div style={{ padding: '0 26px', textAlign: 'center' }}>
      <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.22em', color: C.grey, textTransform: 'uppercase' }}>{label}</div>
      <div style={{ marginTop: 6, fontSize: 18, fontWeight: 800, color: C.navy }}>{value}</div>
    </div>
  );
  const rule = <div style={{ width: 1, height: 40, background: '#CBD5E1' }} />;
  const signature = (title: string) => (
    <div style={{ width: 250, textAlign: 'center' }}>
      <div style={{ borderTop: `1.5px solid ${C.navy}`, paddingTop: 8, fontSize: 13, fontWeight: 700, color: C.navy }}>{title}</div>
      <div style={{ marginTop: 2, fontSize: 10.5, color: C.grey, letterSpacing: '0.06em' }}>Mind Forge AI Academy</div>
    </div>
  );

  return (
    // The certificate itself stays in English in every interface language: it is a formal document,
    // and its fixed layout (wide letter spacing) does not suit translated text.
    <div data-no-translate style={{ position: 'relative', width: W, height: H, overflow: 'hidden', fontFamily: SANS, color: C.navy, background: '#fff' }}>
      <Corners />
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
        {/* Academy */}
        <div style={{ marginTop: 70, display: 'flex', alignItems: 'center', gap: 14 }}>
          <BrandIcon size={46} />
          <div style={{ textAlign: 'left' }}>
            <div style={{ fontSize: 17, fontWeight: 800, letterSpacing: '0.3em' }}>MIND FORGE AI ACADEMY</div>
            <div style={{ marginTop: 3, fontSize: 10.5, fontWeight: 600, letterSpacing: '0.34em', color: C.grey }}>INSTITUTE OF APPLIED LEARNING</div>
          </div>
        </div>

        {/* Title */}
        <div style={{ marginTop: 30, fontSize: 58, fontWeight: 800, letterSpacing: '0.16em', lineHeight: 1, paddingLeft: '0.16em' }}>CERTIFICATE</div>
        <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 16 }}>
          <span style={{ width: 70, height: 2, background: C.cyan }} />
          <span style={{ fontSize: 16, fontWeight: 700, letterSpacing: '0.5em', color: C.royal, paddingLeft: '0.5em' }}>OF COMPLETION</span>
          <span style={{ width: 70, height: 2, background: C.cyan }} />
        </div>

        {/* Recipient */}
        <div style={{ marginTop: 34, fontSize: 11.5, fontWeight: 700, letterSpacing: '0.3em', color: C.grey }}>THIS CERTIFICATE IS PRESENTED TO</div>
        <div style={{ marginTop: 10, maxWidth: 760, fontFamily: SERIF, fontSize: nameSize, fontWeight: 700, lineHeight: 1.12, color: C.navy }}>{name}</div>
        <div style={{ marginTop: 12, width: 440, height: 2, background: `linear-gradient(90deg, transparent, ${C.royal} 18%, ${C.cyan} 82%, transparent)` }} />

        {/* Programme */}
        <div style={{ marginTop: 16, fontSize: 14, color: C.grey }}>for successfully completing the learning programme</div>
        <div style={{ marginTop: 6, maxWidth: 720, fontSize: topicSize, fontWeight: 800, lineHeight: 1.2, color: C.royal }}>
          {journey.topic}
          {lang && <span style={{ fontSize: '0.75em', fontWeight: 700, color: C.bright, whiteSpace: 'nowrap' }}> ({lang})</span>}
        </div>

        {/* Details and grade */}
        {/* Three equal columns with dividers between them; each item is centred in its column. */}
        <div style={{ marginTop: 26, display: 'grid', gridTemplateColumns: '220px 1px 220px 1px 220px', alignItems: 'center', justifyItems: 'center' }}>
          {detail('Level', journey.difficulty)}
          {rule}
          {detail('Lessons completed', `${journey.steps.length} of ${journey.steps.length}`)}
          {rule}
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, background: C.navy, borderRadius: 12, padding: '10px 22px', boxShadow: `0 0 0 3px #fff, 0 0 0 4.5px ${C.cyan}` }}>
            <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.22em', color: '#67E8F9', textAlign: 'left', lineHeight: 1.35 }}>OVERALL<br />GRADE</div>
            <div style={{ fontSize: 34, fontWeight: 800, color: '#fff', lineHeight: 1 }}>{grade}</div>
          </div>
        </div>

        {/* Signatures and seal */}
        <div style={{ marginTop: 'auto', marginBottom: 92, display: 'flex', alignItems: 'flex-end', gap: 64 }}>
          {signature('Director of Learning')}
          <div style={{ marginBottom: -18 }}><Seal certNo={certNo} /></div>
          {signature('Head of Programmes')}
        </div>
      </div>

      {/* Issue details, kept inside the border and clear of the corner shapes */}
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 52, display: 'flex', justifyContent: 'center', gap: 34, fontSize: 11.5, color: C.grey }}>
        <span>Date of issue: <b style={{ color: C.navy }}>{issued.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}</b></span>
        <span>Certificate No. <b style={{ color: C.navy, letterSpacing: '0.06em' }}>{certNo}</b></span>
      </div>
    </div>
  );
}

/** Scales the fixed-size certificate to the available width for the on-screen preview. */
function ScaledPreview({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const update = () => setScale(Math.min(1, el.clientWidth / W));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={box} className="w-full">
      <div className="overflow-hidden rounded-lg shadow-pop ring-1 ring-black/5" style={{ width: W * scale, height: H * scale, margin: '0 auto' }}>
        <div style={{ width: W, height: H, transform: `scale(${scale})`, transformOrigin: 'top left' }}>{children}</div>
      </div>
    </div>
  );
}

// Print only the certificate, as one A4-landscape page. Scoped to this page: the app is hidden
// and a print copy (rendered outside #root) is shown at full size.
const PRINT_CSS = `
@page { size: 297mm 210mm; margin: 0; }
#certificate-print { display: none; }
@media print {
  html, body { margin: 0 !important; padding: 0 !important; background: #fff !important; }
  #root { display: none !important; }
  #certificate-print { display: block !important; position: absolute; left: 0; top: 0; width: 297mm; height: 209.5mm; overflow: hidden; }
  #certificate-print, #certificate-print * { visibility: visible !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}
`;

export function CertificateView() {
  const { id } = useParams();
  const state = useAppState();
  const acc = currentAccount(state);
  const journey = myJourney(state, id);
  const server = useServerCertificates();
  useCertificateFont();

  if (server.status === 'loading') {
    return (
      <div className="space-y-6" aria-busy="true">
        <div className="skeleton h-9 w-56" />
        <div className="skeleton mx-auto aspect-[297/210] w-full max-w-[1122px]" />
      </div>
    );
  }

  if (server.status === 'error') {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Could not load this certificate"
        text="The grade comes from the server and it could not be reached. Refresh the page to try again."
        action={<Link className="btn" to="/certificates">Back to certificates</Link>}
      />
    );
  }

  const info = journey ? server.byId.get(journey.id) : undefined;
  if (!acc || !journey || !info?.eligible || !info.grade) {
    return (
      <EmptyState
        icon={Award}
        title="Certificate not available"
        text={`It is issued for a certified journey when every lesson and the final assessment are completed with at least ${CERTIFICATE_THRESHOLD}% of the total marks.`}
        action={<Link className="btn" to="/certificates">Back to certificates</Link>}
      />
    );
  }

  const issued = issueDate(journey);
  const certNo = certificateNumber(journey, issued);
  const topic = journey.topic;
  const doc = <CertificateDocument name={acc.name} journey={journey} grade={info.grade} issued={issued} certNo={certNo} />;

  async function download() {
    await document.fonts.ready;
    const title = document.title;
    // Browsers use the page title as the suggested PDF file name.
    document.title = `Mind Forge AI Certificate - ${topic} - ${certNo}`;
    window.print();
    document.title = title;
  }

  return (
    <div className="space-y-6">
      <style>{PRINT_CSS}</style>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BackLink to="/certificates">Back to certificates</BackLink>
        <button className="btn" onClick={download}><Printer size={16} />Download PDF</button>
      </div>
      <ScaledPreview>{doc}</ScaledPreview>
      <p className="text-center text-xs text-fg-subtle">
        In the print window, choose "Save as PDF". The page is set to A4 landscape with no margins.
      </p>
      {createPortal(<div id="certificate-print">{doc}</div>, document.body)}
    </div>
  );
}
