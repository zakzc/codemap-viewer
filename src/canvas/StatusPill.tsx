import type { HighlightResult } from "../highlight/traverse.ts";

interface StatusPillProps {
  /** Name of the selected item; null when nothing is selected. */
  name: string | null;
  pinned: boolean;
  result: HighlightResult | null;
}

export function StatusPill({ name, pinned, result }: StatusPillProps) {
  return (
    <div className="status-pill" role="status" aria-live="polite">
      {name === null || result === null ? (
        "Hover or click to explore"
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
