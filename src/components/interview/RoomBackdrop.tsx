import { Braces, ClipboardList, Code2, Cpu, FileText, Mic, Terminal } from 'lucide-react';

const PARTICLES: { left: string; top: string; delay: string; size: number }[] = [
  { left: '12%', top: '22%', delay: '0s', size: 3 },
  { left: '30%', top: '70%', delay: '1.2s', size: 2 },
  { left: '48%', top: '14%', delay: '2.4s', size: 2 },
  { left: '62%', top: '58%', delay: '0.6s', size: 3 },
  { left: '78%', top: '30%', delay: '1.8s', size: 2 },
  { left: '88%', top: '76%', delay: '3s', size: 2 },
  { left: '22%', top: '42%', delay: '2.1s', size: 2 },
  { left: '56%', top: '86%', delay: '0.3s', size: 3 },
];

/** Decorative, non-interactive room elements: circuit lines, floating tools and particles. */
export function RoomBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <svg className="absolute inset-0 h-full w-full text-accent opacity-[0.22]" viewBox="0 0 800 400" preserveAspectRatio="xMidYMid slice" fill="none" stroke="currentColor" strokeWidth="1">
        <path d="M0 80 H180 L220 120 H360" />
        <path d="M800 60 H620 L580 100 H470 L450 130" />
        <path d="M400 0 V40 L430 70 V120" />
        <path d="M0 320 H140 L170 290 H300" className="circuit-flow" />
        <path d="M800 340 H660 L630 300 H520" className="circuit-flow" />
        <circle cx="360" cy="120" r="3" fill="currentColor" />
        <circle cx="470" cy="130" r="3" fill="currentColor" />
        <circle cx="180" cy="80" r="3" fill="currentColor" />
        <circle cx="620" cy="60" r="3" fill="currentColor" />
      </svg>

      <div className="absolute -left-16 -top-10 h-56 w-56 rounded-full bg-accent/20 blur-3xl" />
      <div className="absolute -bottom-12 -right-10 h-56 w-56 rounded-full bg-accent-strong/20 blur-3xl" />

      <Cpu size={22} className="float-anim absolute left-[6%] top-[14%] text-accent/70" />
      <Code2 size={22} className="float-anim absolute right-[8%] top-[16%] text-accent/70" style={{ animationDelay: '1.5s' }} />
      <FileText size={20} className="float-anim absolute bottom-[16%] left-[8%] text-fg-subtle" style={{ animationDelay: '0.8s' }} />
      <ClipboardList size={20} className="float-anim absolute bottom-[20%] right-[10%] hidden text-fg-subtle sm:block" style={{ animationDelay: '2.2s' }} />
      <Braces size={18} className="float-anim absolute left-[44%] top-[8%] hidden text-accent/60 md:block" style={{ animationDelay: '3s' }} />
      <Terminal size={18} className="float-anim absolute right-[30%] top-[10%] hidden text-fg-subtle md:block" style={{ animationDelay: '0.4s' }} />
      <Mic size={18} className="float-anim absolute bottom-[8%] left-[44%] hidden text-accent/60 md:block" style={{ animationDelay: '1.9s' }} />

      <span className="absolute left-[4%] top-[46%] hidden font-mono text-[11px] text-accent/60 sm:block">{'const answer = await listen();'}</span>

      {PARTICLES.map((p, i) => (
        <span
          key={i}
          className="twinkle absolute rounded-full bg-accent"
          style={{ left: p.left, top: p.top, width: p.size, height: p.size, animationDelay: p.delay }}
        />
      ))}
    </div>
  );
}
