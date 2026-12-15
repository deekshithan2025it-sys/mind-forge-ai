import { diagramDefs } from './content';
import type { DiagramId } from '../types';

// Diagram definitions are stored in the database (see content.ts). This file gives
// the shape of a definition and a lookup for the diagram component.
export type DiagramDef =
  | { kind: 'flow'; title: string; steps: string[] }
  | { kind: 'nested'; title: string; labels: string[] }
  | { kind: 'matrix'; title: string; rows: string[]; cols: string[]; cells: number[][]; names: string[][] };

export function diagramFor(id: DiagramId): DiagramDef | undefined {
  return diagramDefs()[id];
}

export function diagramIds(): DiagramId[] {
  return Object.keys(diagramDefs()) as DiagramId[];
}
