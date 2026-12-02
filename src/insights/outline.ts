import { childNodes } from "../canvas/cards.ts";
import { describe } from "../model/describe.ts";
import type { LoadedMap, NodeId, NodeKind } from "../model/types.ts";

export const MAX_OUTLINE = 200;
/** Lines shown on each side of a call line. */
export const PEEK_CONTEXT = 4;
/** The source reader adds this many lines around the range it is asked for (`source.rs`). */
const READER_CONTEXT = 3;

export interface OutlineItem {
  id: NodeId;
  kind: NodeKind;
  name: string;
  exported?: boolean;
  text?: string;
  start?: number;
  end?: number;
  /** Distinct other nodes with an edge into this one. */
  usedBy: number;
}

export interface Outline {
  items: OutlineItem[];
  more: number;
}

/** The symbols of a file in source order. `undefined` for anything that is not a file. */
export function outlineOf(id: NodeId, map: LoadedMap): Outline | undefined {
  if (map.nodes.get(id)?.kind !== "file") return undefined;
  const symbols = childNodes(map, id).sort(
    (a, b) => (a.range?.start ?? Infinity) - (b.range?.start ?? Infinity) || a.name.localeCompare(b.name),
  );
  const items = symbols.slice(0, MAX_OUTLINE).map((node) => {
    const sources = new Set((map.indexes.incoming.get(node.id) ?? []).map((edge) => edge.from));
    sources.delete(node.id);
    return {
      id: node.id,
      kind: node.kind,
      name: node.name,
      exported: node.exported,
      text: describe(node),
      start: node.range?.start,
      end: node.range?.end,
      usedBy: sources.size,
    };
  });
  return { items, more: symbols.length - items.length };
}

/** The range to ask the reader for so that its answer covers `PEEK_CONTEXT` lines each side of `line`. */
export function peekRange(line: number): { start: number; end: number } {
  const extra = PEEK_CONTEXT - READER_CONTEXT;
  return { start: Math.max(1, line - extra), end: line + extra };
}

export interface PeekLine {
  number: number;
  text: string;
  /** The line where the relationship appears. */
  call: boolean;
}

export function peekLines(startLine: number, lines: readonly string[], at: number): PeekLine[] {
  return lines
    .map((text, index) => ({ number: startLine + index, text, call: startLine + index === at }))
    .filter((line) => Math.abs(line.number - at) <= PEEK_CONTEXT);
}
