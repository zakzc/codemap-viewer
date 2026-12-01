export interface Link {
  from: string;
  to: string;
}

/**
 * Strongly connected components (Tarjan), iterative so a chain of 20,000 nodes does not overflow the stack.
 * Edges to nodes that are not in `ids` are ignored. Every node is in exactly one group.
 */
export function stronglyConnected(ids: readonly string[], edges: readonly Link[]): string[][] {
  const known = new Set(ids);
  const next = new Map<string, string[]>();
  for (const edge of edges) {
    if (!known.has(edge.from) || !known.has(edge.to)) continue;
    const list = next.get(edge.from) ?? [];
    list.push(edge.to);
    next.set(edge.from, list);
  }

  const index = new Map<string, number>();
  const low = new Map<string, number>();
  const onStack = new Set<string>();
  const stack: string[] = [];
  const groups: string[][] = [];
  let counter = 0;

  for (const start of ids) {
    if (index.has(start)) continue;
    const work: { id: string; edge: number }[] = [{ id: start, edge: 0 }];
    index.set(start, counter);
    low.set(start, counter);
    counter += 1;
    stack.push(start);
    onStack.add(start);
    while (work.length > 0) {
      const frame = work[work.length - 1];
      if (frame === undefined) break;
      const targets = next.get(frame.id) ?? [];
      if (frame.edge < targets.length) {
        const target = targets[frame.edge] as string;
        frame.edge += 1;
        if (!index.has(target)) {
          index.set(target, counter);
          low.set(target, counter);
          counter += 1;
          stack.push(target);
          onStack.add(target);
          work.push({ id: target, edge: 0 });
        } else if (onStack.has(target)) {
          low.set(frame.id, Math.min(low.get(frame.id) ?? 0, index.get(target) ?? 0));
        }
        continue;
      }
      work.pop();
      const parent = work[work.length - 1];
      if (parent !== undefined) low.set(parent.id, Math.min(low.get(parent.id) ?? 0, low.get(frame.id) ?? 0));
      if (low.get(frame.id) !== index.get(frame.id)) continue;
      const group: string[] = [];
      for (let id = stack.pop(); id !== undefined; id = stack.pop()) {
        onStack.delete(id);
        group.push(id);
        if (id === frame.id) break;
      }
      groups.push(group);
    }
  }
  return groups;
}

/** Nodes that are in a cycle with another node (a group of two or more). A self-loop does not count. */
export function cycleMembers(ids: readonly string[], edges: readonly Link[]): Set<string> {
  const members = new Set<string>();
  for (const group of stronglyConnected(ids, edges)) {
    if (group.length > 1) for (const id of group) members.add(id);
  }
  return members;
}
