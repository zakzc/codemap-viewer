import type { HighlightResult } from "../highlight/traverse.ts";
import { dashFor } from "./lines.ts";
import type { LineShape } from "./lines.ts";

type LineState = "normal" | "out" | "in" | "dim";

const LINE_ORDER: Record<LineState, number> = { dim: 0, normal: 1, out: 2, in: 2 };

interface RelationshipLinesProps {
  shapes: readonly LineShape[];
  highlight: HighlightResult | null;
  /** Keeps the arrowhead ids apart when two views are in the page. */
  markerPrefix: string;
}

/** Relationship lines with their arrowheads; lit lines are drawn on top. */
export function RelationshipLines({ shapes, highlight, markerPrefix }: RelationshipLinesProps) {
  const lineState = (key: string): LineState => {
    if (highlight === null) return "normal";
    if (highlight.outgoing.has(key)) return "out";
    if (highlight.incoming.has(key)) return "in";
    return "dim";
  };
  const ordered = [...shapes].sort((a, b) => LINE_ORDER[lineState(a.key)] - LINE_ORDER[lineState(b.key)]);
  return (
    <>
      <defs>
        {(["normal", "out", "in"] as const).map((state) => (
          <marker key={state} id={`${markerPrefix}-${state}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0 1 L10 5 L0 9 z" className={`arrowhead arrowhead-${state}`} />
          </marker>
        ))}
      </defs>
      <g className="relationship-lines">
        {ordered.map((shape) => {
          const state = lineState(shape.key);
          return (
            <g key={shape.key} className={`line-${state}`}>
              <title>{`${shape.kind}${shape.count > 1 ? ` ×${shape.count}` : ""} (${shape.confidence})`}</title>
              <path d={shape.d} strokeDasharray={dashFor(shape.confidence)} markerEnd={`url(#${markerPrefix}-${state === "dim" ? "normal" : state})`} />
              {shape.count > 1 && state !== "dim" && (
                <text className="line-count" x={shape.labelX} y={shape.labelY} textAnchor="middle">×{shape.count}</text>
              )}
            </g>
          );
        })}
      </g>
    </>
  );
}
