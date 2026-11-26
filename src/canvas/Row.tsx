import type { KeyboardEvent } from "react";
import { CARD_WIDTH, ROW_HEIGHT } from "../layout/geometry.ts";
import type { NodeKind } from "../model/types.ts";
import type { RowModel } from "./cards.ts";
import { isRowDimmed, isSelected } from "./interaction.ts";
import type { Interaction } from "./interaction.ts";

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
  ix: Interaction;
}

export function Row({ row, y, ix }: RowProps) {
  const sel = { id: row.id, kind: "row" } as const;
  const inside = ix.connectedInside.get(row.id);
  const marks = [row.hasNote ? "✎" : "", ...row.badges, inside === undefined ? "" : `${inside} linked`]
    .filter(Boolean)
    .join(" ");
  const action = row.expanded ? "Collapse" : "Expand";
  const indent = row.depth * INDENT;
  const degree = ix.degrees.get(row.id);
  const label = `${row.name}, ${row.kind}, ${degree?.out ?? 0} outgoing, ${degree?.in ?? 0} incoming`;
  const classes = ["row"];
  if (row.depth > 0) classes.push("row-used");
  if (isSelected(ix.selected, row.id, "row")) classes.push("row-selected");
  if (isRowDimmed(row.id, ix.emphasised)) classes.push("dimmed");

  const toggle = () => ix.onToggle(row.id);
  const onKeyDown = (event: KeyboardEvent<SVGGElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      ix.onPin(sel);
    } else if (event.key === "ArrowRight" && row.canExpand && !row.expanded) {
      event.preventDefault();
      toggle();
    } else if (event.key === "ArrowLeft" && row.expanded) {
      event.preventDefault();
      toggle();
    }
  };

  return (
    <g
      className={classes.join(" ")}
      transform={`translate(0 ${y})`}
      role="button"
      tabIndex={0}
      aria-label={label}
      aria-pressed={isSelected(ix.pinned, row.id, "row")}
      aria-expanded={row.canExpand ? row.expanded : undefined}
      onPointerEnter={() => ix.onHover(sel)}
      onPointerLeave={() => ix.onHover(null)}
      onFocus={() => ix.onHover(sel)}
      onBlur={() => ix.onHover(null)}
      onClick={() => ix.onPin(sel)}
      onKeyDown={onKeyDown}
    >
      <title>{row.name}</title>
      <rect className="row-bg" width={CARD_WIDTH} height={ROW_HEIGHT} />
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
          aria-hidden="true"
          onClick={(event) => {
            event.stopPropagation();
            toggle();
          }}
        >
          <title>{`${action} ${row.name}`}</title>
          <rect x={CARD_WIDTH - 24} y={4} width={18} height={ROW_HEIGHT - 8} rx={4} />
          <text x={CARD_WIDTH - 15} y={ROW_HEIGHT / 2} textAnchor="middle">
            {row.expanded ? "−" : "+"}
          </text>
        </g>
      )}
    </g>
  );
}
