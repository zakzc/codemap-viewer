import type { Confidence, CodeEdge, EdgeKind, MapIndexes, NodeId } from "./types.ts";

export interface VisibleLine {
  from: NodeId;
  to: NodeId;
  kind: EdgeKind;
  /** Sum of the merged edges' counts. */
  count: number;
  confidence: Confidence;
}

/** Identity of a merged line: same two ends and kind. */
export function lineKey(line: Pick<VisibleLine, "from" | "to" | "kind">): string {
  return `${line.from}\u0000${line.kind}\u0000${line.to}`;
}

/** The node itself if visible, else its closest visible ancestor, else null. */
export function nearestVisible(
  id: NodeId,
  indexes: MapIndexes,
  visible: ReadonlySet<NodeId>,
): NodeId | null {
  if (visible.has(id)) return id;
  for (const ancestor of indexes.ancestors.get(id) ?? []) {
    if (visible.has(ancestor)) return ancestor;
  }
  return null;
}

const CONFIDENCE_RANK: Record<Confidence, number> = { exact: 0, inferred: 1, heuristic: 2, manual: 3 };

/** Weakest automatic confidence wins; `manual` only if every merged edge is manual. */
export function mergeConfidence(a: Confidence, b: Confidence): Confidence {
  if (a === "manual") return b;
  if (b === "manual") return a;
  return CONFIDENCE_RANK[a] >= CONFIDENCE_RANK[b] ? a : b;
}

/**
 * Draws edges between visible ends: each end moves to its nearest visible ancestor,
 * lines between the same two ends and kind merge (counts add up), edges whose kind
 * is filtered out or whose ends cannot be placed or collapse into one item are dropped.
 */
export function resolveLines(
  edges: readonly CodeEdge[],
  indexes: MapIndexes,
  visible: ReadonlySet<NodeId>,
  kinds: ReadonlySet<EdgeKind>,
): VisibleLine[] {
  const merged = new Map<string, VisibleLine>();
  for (const edge of edges) {
    if (!kinds.has(edge.kind)) continue;
    const from = nearestVisible(edge.from, indexes, visible);
    const to = nearestVisible(edge.to, indexes, visible);
    if (from === null || to === null || from === to) continue;

    const confidence = edge.confidence ?? "exact";
    const count = edge.count ?? 1;
    const key = `${from}\u0000${edge.kind}\u0000${to}`;
    const line = merged.get(key);
    if (line) {
      line.count += count;
      line.confidence = mergeConfidence(line.confidence, confidence);
    } else {
      merged.set(key, { from, to, kind: edge.kind, count, confidence });
    }
  }
  return [...merged.values()];
}
