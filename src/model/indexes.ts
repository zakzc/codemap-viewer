import type { CodeEdge, CodeNode, MapIndexes, NodeId } from "./types.ts";

export function createIndexes(): MapIndexes {
  return {
    childrenByParent: new Map(),
    outgoing: new Map(),
    incoming: new Map(),
    ancestors: new Map(),
  };
}

function push<K, V>(map: Map<K, V[]>, key: K, value: V): void {
  const items = map.get(key);
  if (items) items.push(value);
  else map.set(key, [value]);
}

type Linked = Pick<CodeNode, "id" | "parent">;

/** Nearest first, self excluded. Stops at a missing parent or a cycle. */
export function ancestorsOf(node: Linked, nodes: ReadonlyMap<NodeId, Linked>): NodeId[] {
  const chain: NodeId[] = [];
  const seen = new Set<NodeId>([node.id]);
  let parent = node.parent;
  while (parent !== null && !seen.has(parent) && nodes.has(parent)) {
    chain.push(parent);
    seen.add(parent);
    parent = nodes.get(parent)?.parent ?? null;
  }
  return chain;
}

/** Adds `added` to the indexes. `nodes` must already contain them (and every node loaded so far). */
export function indexNodes(
  indexes: MapIndexes,
  added: readonly CodeNode[],
  nodes: ReadonlyMap<NodeId, CodeNode>,
): void {
  for (const node of added) {
    if (node.parent !== null) push(indexes.childrenByParent, node.parent, node.id);
    indexes.ancestors.set(node.id, ancestorsOf(node, nodes));
  }
}

export function indexEdges(indexes: MapIndexes, added: readonly CodeEdge[]): void {
  for (const edge of added) {
    push(indexes.outgoing, edge.from, edge);
    push(indexes.incoming, edge.to, edge);
  }
}
