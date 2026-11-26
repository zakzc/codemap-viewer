import { CARD_WIDTH, ROW_HEIGHT } from "../layout/geometry.ts";
import type { NodeKind } from "../model/types.ts";
import type { RowModel } from "./cards.ts";

const ICONS: Record<NodeKind, string> = {
  project: "◆", package: "▣", directory: "▭", file: "▤", component: "◫", hook: "↺",
  function: "ƒ", class: "◈", type: "τ", store: "▥", route: "⇢", endpoint: "⇆",
  command: "⌘", external: "◌", asset: "▫",
};

const MAX_NAME_CHARS = 22;
const INDENT = 14;

export function kindIcon(kind: NodeKind | "tools"): string {
  return kind === "tools" ? "◌" : ICONS[kind];
}

function shortName(name: string, depth: number): string {
  const max = MAX_NAME_CHARS - depth;
  if (name.length <= max) return name;
  return `${name.slice(0, max - 1)}…`;
}

interface RowProps {
  row: RowModel;
  y: number;
  onToggle: (id: string) => void;
}

export function Row({ row, y, onToggle }: RowProps) {
  const marks = [row.hasNote ? "✎" : "", ...row.badges].filter(Boolean).join(" ");
  const action = row.expanded ? "Collapse" : "Expand";
  const indent = row.depth * INDENT;
  return (
    <g className={row.depth > 0 ? "row row-used" : "row"} transform={`translate(0 ${y})`}>
      <title>{row.name}</title>
      {row.depth > 0 && (
        <path className="row-used-guide" d={`M${indent + 2} 0 V${ROW_HEIGHT / 2} H${indent + 10}`} />
      )}
      <text className="row-icon" x={14 + indent} y={ROW_HEIGHT / 2}>{kindIcon(row.kind)}</text>
      <text className="row-name" x={28 + indent} y={ROW_HEIGHT / 2}>{shortName(row.name, row.depth)}</text>
      <text className="row-badges" x={CARD_WIDTH - 48} y={ROW_HEIGHT / 2} textAnchor="end">
        {marks}
      </text>
      {row.detail !== undefined && (
        <text className="row-loc" x={CARD_WIDTH - 12} y={ROW_HEIGHT / 2} textAnchor="end">
          {row.detail}
        </text>
      )}
      {row.loc !== undefined && (
        <text className="row-loc" x={CARD_WIDTH - 30} y={ROW_HEIGHT / 2} textAnchor="end">
          {row.loc}
        </text>
      )}
      {row.canExpand && (
        <g
          className="row-toggle"
          role="button"
          tabIndex={0}
          aria-label={`${action} ${row.name}`}
          aria-expanded={row.expanded}
          onClick={(event) => {
            event.stopPropagation();
            onToggle(row.id);
          }}
          onKeyDown={(event) => {
            if (event.key !== "Enter" && event.key !== " ") return;
            event.preventDefault();
            onToggle(row.id);
          }}
        >
          <rect x={CARD_WIDTH - 24} y={4} width={18} height={ROW_HEIGHT - 8} rx={4} />
          <text x={CARD_WIDTH - 15} y={ROW_HEIGHT / 2} textAnchor="middle">
            {row.expanded ? "−" : "+"}
          </text>
        </g>
      )}
    </g>
  );
}
