/** One relationship whose call site is being looked at. `at` is missing when the map has no location. */
export interface PeekTarget {
  title: string;
  at?: { path: string; line: number };
}

/** Only one peek is open: another replaces it, the same one closes it. */
export function togglePeekTarget(open: PeekTarget | null, next: PeekTarget): PeekTarget | null {
  const same = open !== null && open.title === next.title && open.at?.path === next.at?.path && open.at?.line === next.at?.line;
  return same ? null : next;
}

interface PeekContext {
  map: unknown;
  pinned: string | null;
}

/** A peek belongs to the pinned item of one map: it closes when either changes. */
export function keepPeek(peek: PeekTarget | null, before: PeekContext, after: PeekContext): PeekTarget | null {
  return before.map === after.map && before.pinned === after.pinned ? peek : null;
}
