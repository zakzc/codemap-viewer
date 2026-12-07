import type { KeyboardEvent } from "react";
import { DIVE_TYPE_COLOURS, DIVE_TYPE_LABELS } from "../dive/diveTypes.ts";
import { CARD_WIDTH, ROW_HEIGHT } from "../layout/geometry.ts";
import type { NodeKind } from "../model/types.ts";
import type { V5NodeKind } from "../model/v5Types.ts";
import { Icon } from "../sidebar/icons.tsx";
import type { RowModel } from "./cards.ts";
import { isRowDimmed, isSelected, rowClasses } from "./interaction.ts";
import type { Interaction, Side } from "./interaction.ts";

const ICONS: Record<NodeKind | V5NodeKind, string> = {
  project: "◆", package: "▣", directory: "▭", file: "▤", component: "◫", hook: "↺",
  function: "ƒ", class: "◈", type: "τ", store: "▥", route: "⇢", endpoint: "⇆",
  command: "⌘", external: "◌", asset: "▫",
  // Schema 5 kinds, seen as rows inside a dive; those the views rename keep the look of their app kind.
  repo: "◆", interface: "τ", slice: "▥", context: "▥", action: "ƒ", reducer: "ƒ", selector: "ƒ", endpointRef: "⇆",
  parameter: "▷", variable: "𝑥", state: "◉", effect: "⚡︎", property: "·", field: "·", method: "ƒ", scope: "{}",
  import: "↘", styleRule: "#", styleToken: "◇",
};

const MAX_NAME_CHARS = 22;
const INDENT = 14;
/** Room the eye takes, left of where `+` sits; marks and line counts move over by this. */
const DIVE_WIDTH = 24;

export function kindIcon(kind: NodeKind | V5NodeKind | "tools"): string {
  return kind === "tools" ? "◌" : ICONS[kind];
}

function shortName(name: string, depth: number): string {
  const max = MAX_NAME_CHARS - depth;
  if (name.length <= max) return name;
  return `${name.slice(0, max - 1)}…`;
}

/** Spoken suffix: colour alone must not carry the path. */
export function sideLabel(side: Side | undefined): string {
  if (side === "before") return ", before the selection";
  if (side === "after") return ", after the selection";
  if (side === "both") return ", before and after the selection";
  return "";
}

interface RowProps {
  row: RowModel;
  y: number;
  ix: Interaction;
}

export function Row({ row, y, ix }: RowProps) {
  const sel = { id: row.id, kind: "row" } as const;
  const inside = ix.connectedInside.get(row.id);
  const position = ix.order.get(row.id);
  const marks = [position === undefined ? "" : `#${position}`, row.hasNote ? "✎" : "", ...row.badges, inside === undefined ? "" : `${inside} linked`]
    .filter(Boolean)
    .join(" ");
  const action = row.expanded ? "Collapse" : "Expand";
  const indent = row.depth * INDENT;
  const degree = ix.degrees.get(row.id);
  const side = ix.side.get(row.id);
  const dive = row.canDive && ix.onDive !== undefined ? () => ix.onDive?.(row.id) : undefined;
  const markShift = dive === undefined ? 0 : DIVE_WIDTH;
  const diveHint = dive === undefined ? "" : ", press D to dive in";
  const label = `${row.name}, ${row.kind}, ${degree?.out ?? 0} outgoing, ${degree?.in ?? 0} incoming${sideLabel(side)}${diveHint}`;
  const classes = ["row"];
  if (row.depth > 0) classes.push("row-used");
  classes.push(...rowClasses(side, isRowDimmed(row.id, ix.emphasised), isSelected(ix.selected, row.id, "row")));

  const typeColour = row.diveType === undefined ? undefined : DIVE_TYPE_COLOURS[row.diveType];
  const extra = row.diveType === undefined ? row.description : DIVE_TYPE_LABELS[row.diveType];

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
    } else if (event.key.toLowerCase() === "d" && !event.metaKey && !event.ctrlKey && !event.altKey && dive !== undefined) {
      event.preventDefault();
      dive();
    }
  };

  return (
    <g
      className={classes.join(" ")}
      transform={`translate(0 ${y})`}
      data-node-id={row.id}
      role="button"
      tabIndex={0}
      aria-label={label}
      aria-pressed={isSelected(ix.pinned, row.id, "row")}
      aria-expanded={row.canExpand ? row.expanded : undefined}
      onClick={() => ix.onPin(sel)}
      onKeyDown={onKeyDown}
    >
      <title>{extra === undefined ? row.name : `${row.name} — ${extra}`}</title>
      <rect className="row-bg" width={CARD_WIDTH} height={ROW_HEIGHT} />
      {side !== undefined && side !== "after" && (
        <rect className="path-bar path-bar-before" width={3} height={side === "both" ? ROW_HEIGHT / 2 : ROW_HEIGHT} />
      )}
      {side !== undefined && side !== "before" && (
        <rect className="path-bar path-bar-after" y={side === "both" ? ROW_HEIGHT / 2 : 0} width={3} height={side === "both" ? ROW_HEIGHT / 2 : ROW_HEIGHT} />
      )}
      {row.depth > 0 && (
        <path className="row-used-guide" d={`M${indent + 2} 0 V${ROW_HEIGHT / 2} H${indent + 10}`} />
      )}
      {typeColour !== undefined && <rect className="row-type" x={5} y={4} width={4} height={ROW_HEIGHT - 8} rx={2} style={{ fill: typeColour }} />}
      <text className="row-icon" x={14 + indent} y={ROW_HEIGHT / 2} style={typeColour === undefined ? undefined : { fill: typeColour, fontWeight: 700 }}>
        {kindIcon(row.kind)}
      </text>
      <text className="row-name" x={28 + indent} y={ROW_HEIGHT / 2}>{shortName(row.name, row.depth)}</text>
      <text className="row-badges" x={CARD_WIDTH - 51 - markShift} y={ROW_HEIGHT / 2} textAnchor="end">
        {marks}
      </text>
      {row.detail !== undefined && (
        <text className="row-loc" x={CARD_WIDTH - 12} y={ROW_HEIGHT / 2} textAnchor="end">
          {row.detail}
        </text>
      )}
      {row.loc !== undefined && (
        <text className="row-loc" x={CARD_WIDTH - 33 - markShift} y={ROW_HEIGHT / 2} textAnchor="end">
          {row.loc}
        </text>
      )}
      {dive !== undefined && (
        <g
          className="row-toggle row-dive"
          aria-hidden="true"
          onClick={(event) => {
            event.stopPropagation();
            dive();
          }}
        >
          <title>{`Dive in: see inside ${row.name}`}</title>
          <rect x={CARD_WIDTH - 27 - DIVE_WIDTH} y={2.5} width={21} height={ROW_HEIGHT - 5} rx={4} />
          <g transform={`translate(${CARD_WIDTH - 24 - DIVE_WIDTH} ${(ROW_HEIGHT - 15) / 2})`}>
            <Icon name="public" size={15} />
          </g>
        </g>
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
          <rect x={CARD_WIDTH - 27} y={2.5} width={21} height={ROW_HEIGHT - 5} rx={4} />
          <text x={CARD_WIDTH - 16.5} y={ROW_HEIGHT / 2} textAnchor="middle">
            {row.expanded ? "−" : "+"}
          </text>
        </g>
      )}
    </g>
  );
}
