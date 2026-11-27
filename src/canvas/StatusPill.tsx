import type { HighlightResult } from "../highlight/traverse.ts";

interface StatusPillProps {
  /** Name of the selected item; null when nothing is selected. */
  name: string | null;
  pinned: boolean;
  result: HighlightResult | null;
  /** Shown when nothing is selected but a commit is lit. */
  commitText: string | null;
}

export function StatusPill({ name, pinned, result, commitText }: StatusPillProps) {
  return (
    <div className="status-pill" role="status" aria-live="polite">
      {name === null || result === null ? (
        commitText ?? "Hover or click to explore"
      ) : (
        <>
          {pinned && <span aria-label="pinned">📌 </span>}
          {name}: <span className="out">{result.outCount} outgoing</span>,{" "}
          <span className="in">{result.inCount} incoming</span>
        </>
      )}
    </div>
  );
}
