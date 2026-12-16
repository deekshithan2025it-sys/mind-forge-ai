import { diagramFor } from '../services/diagrams';
import type { DiagramId } from '../types';

const BOX_W = 520;
const BOX_H = 48;
const GAP = 26;

function FlowSvg({ id, steps }: { id: string; steps: string[] }) {
  const height = steps.length * BOX_H + (steps.length - 1) * GAP + 16;
  return (
    <svg viewBox={`0 0 ${BOX_W} ${height}`} className="w-full" role="img">
      <defs>
        <marker id={`arrow-${id}`} viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M0,0 L10,5 L0,10 z" fill="#f472b6" />
        </marker>
      </defs>
      {steps.map((label, i) => {
        const y = 8 + i * (BOX_H + GAP);
        return (
          <g key={label}>
            <rect x="0" y={y} width={BOX_W} height={BOX_H} rx="12" fill="#1a2a62" stroke="#a855f7" strokeWidth="1.5" />
            <text x={BOX_W / 2} y={y + BOX_H / 2 + 5} textAnchor="middle" fontSize="15" fill="#f8fafc">{label}</text>
            {i < steps.length - 1 && (
              <line x1={BOX_W / 2} y1={y + BOX_H} x2={BOX_W / 2} y2={y + BOX_H + GAP} stroke="#f472b6" strokeWidth="2" markerEnd={`url(#arrow-${id})`} />
            )}
          </g>
        );
      })}
    </svg>
  );
}

function NestedSvg({ labels }: { labels: string[] }) {
  return (
    <svg viewBox="0 0 400 400" className="mx-auto w-full max-w-md" role="img">
      <circle cx="200" cy="200" r="190" fill="#a855f7" fillOpacity="0.18" stroke="#a855f7" />
      <circle cx="200" cy="230" r="140" fill="#ec4899" fillOpacity="0.25" stroke="#ec4899" />
      <circle cx="200" cy="270" r="80" fill="#db2777" fillOpacity="0.55" stroke="#f472b6" />
      <text x="200" y="45" textAnchor="middle" fontSize="18" fill="#fff">{labels[0]}</text>
      <text x="200" y="120" textAnchor="middle" fontSize="16" fill="#fff">{labels[1]}</text>
      <text x="200" y="275" textAnchor="middle" fontSize="15" fill="#fff">{labels[2]}</text>
    </svg>
  );
}

function MatrixSvg({ rows, cols, cells, names }: { rows: string[]; cols: string[]; cells: number[][]; names: string[][] }) {
  const cw = 150;
  const ch = 96;
  const x0 = 150;
  const y0 = 60;
  return (
    <svg viewBox="0 0 460 330" className="w-full" role="img">
      {cols.map((c, j) => (
        <text key={c} x={x0 + j * cw + cw / 2} y={34} textAnchor="middle" fontSize="13" fill="#cbd5e1">{c}</text>
      ))}
      {rows.map((r, i) => (
        <text key={r} x={x0 - 10} y={y0 + i * ch + ch / 2 + 5} textAnchor="end" fontSize="13" fill="#cbd5e1">{r}</text>
      ))}
      {cells.map((row, i) =>
        row.map((v, j) => (
          <g key={`${i}-${j}`}>
            <rect x={x0 + j * cw + 4} y={y0 + i * ch + 4} width={cw - 8} height={ch - 8} rx="10" fill={i === j ? '#db2777' : '#4c1d95'} fillOpacity="0.55" />
            <text x={x0 + j * cw + cw / 2} y={y0 + i * ch + 42} textAnchor="middle" fontSize="26" fontWeight="bold" fill="#fff">{v}</text>
            <text x={x0 + j * cw + cw / 2} y={y0 + i * ch + 64} textAnchor="middle" fontSize="12" fill="#e2e8f0">{names[i][j]}</text>
          </g>
        )),
      )}
    </svg>
  );
}

export function Diagram({ id }: { id: DiagramId }) {
  const d = diagramFor(id);
  if (!d) return null;
  return (
    <figure className="rounded-2xl border border-line/70 bg-canvas/60 p-5">
      <figcaption className="mb-3 text-xs font-bold uppercase tracking-wider text-fg-subtle">{d.title}</figcaption>
      {d.kind === 'flow' && <FlowSvg id={id} steps={d.steps} />}
      {d.kind === 'nested' && <NestedSvg labels={d.labels} />}
      {d.kind === 'matrix' && <MatrixSvg rows={d.rows} cols={d.cols} cells={d.cells} names={d.names} />}
    </figure>
  );
}
