import type { CodeEdge, MapIndexes, NodeId } from "../model/types.ts";

export interface LoadStep {
  id: NodeId;
  /** How the previous step renders this one (both false for the entry). */
  lazy: boolean;
  conditional: boolean;
}

function renderers(id: NodeId, indexes: MapIndexes): CodeEdge[] {
  return (indexes.incoming.get(id) ?? []).filter((edge) => edge.kind === "renders" && edge.from !== id);
}

/**
 * Shortest chain of `renders` edges from an entry (a node nothing renders) down to `target`,
 * entry first. Cycles are skipped by a visited set. Null when `target` is not in the index at all.
 */
export function loadPath(target: NodeId, indexes: MapIndexes): LoadStep[] | null {
  const next = new Map<NodeId, CodeEdge>();
  const visited = new Set<NodeId>([target]);
  const queue: NodeId[] = [target];
  let entry: NodeId | null = null;
  for (let head = 0; head < queue.length && entry === null; head += 1) {
    const current = queue[head] as NodeId;
    const parents = renderers(current, indexes);
    if (parents.length === 0) {
      entry = current;
      break;
    }
    for (const edge of parents) {
      if (visited.has(edge.from)) continue;
      visited.add(edge.from);
      next.set(edge.from, edge);
      queue.push(edge.from);
    }
  }
  if (entry === null) return null;

  const steps: LoadStep[] = [];
  let id = entry;
  let via: CodeEdge | undefined;
  for (let guard = 0; guard <= visited.size; guard += 1) {
    steps.push({ id, lazy: via?.meta?.lazy === true, conditional: via?.meta?.conditional === true });
    via = next.get(id);
    if (via === undefined) break;
    id = via.to;
  }
  return steps;
}
