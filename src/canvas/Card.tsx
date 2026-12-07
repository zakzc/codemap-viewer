import type { CSSProperties, KeyboardEvent } from "react";
import { CARD_WIDTH, HEADER_HEIGHT, ROW_HEIGHT } from "../layout/geometry.ts";
import type { Box } from "../layout/geometry.ts";
import type { CardModel } from "./cards.ts";
import { cardSide, isCardDimmed, isSelected } from "./interaction.ts";
import type { Interaction } from "./interaction.ts";
import { kindIcon, Row, sideLabel } from "./Row.tsx";

interface CardProps {
  card: CardModel;
  box: Box;
  focused: boolean;
  /** The header only names the card (dive cards). */
  passive?: boolean;
  /** The card of the component being looked inside. */
  dived?: boolean;
  ix: Interaction;
}

function cardClass(card: CardModel, focused: boolean, dimmed: boolean): string {
  const classes = ["card"];
  if (card.kind === "tools") classes.push("card-library");
  else if (focused) classes.push("card-focused");
  if (card.accent?.solo === true) classes.push("card-solo");
  if (dimmed) classes.push("dimmed");
  return classes.join(" ");
}

/** Header band: rounded top corners, square bottom edge on the divider. */
function headerPath(width: number): string {
  const r = 8;
  return `M0 ${HEADER_HEIGHT} V${r} A${r} ${r} 0 0 1 ${r} 0 H${width - r} A${r} ${r} 0 0 1 ${width} ${r} V${HEADER_HEIGHT} Z`;
}

export function Card({ card, box, focused, passive = false, dived = false, ix }: CardProps) {
  const library = card.kind === "tools";
  const sel = { id: card.id, kind: "card" } as const;
  const internalY = HEADER_HEIGHT + card.rows.length * ROW_HEIGHT;
  const side = cardSide(card, ix.side);
  const activate = () => (library ? ix.onPin(sel) : ix.onFocus(card.id));
  const onKeyDown = (event: KeyboardEvent<SVGGElement>) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    activate();
  };
  const kindName = library ? "library" : card.kind;
  const hint = library ? "" : ", press Enter to show only this card";
  const headerControls = passive ? {} : {
    role: "button",
    tabIndex: 0,
    "aria-label": `${card.title}, ${kindName} card${hint}${sideLabel(side)}`,
    "aria-pressed": isSelected(ix.pinned, card.id, "card"),
    onClick: activate,
    onKeyDown,
  };
  const classes = [cardClass(card, focused, isCardDimmed(card, ix.emphasised))];
  if (passive) classes.push("card-passive");
  if (dived) classes.push("card-dived");
  return (
    <g
      className={classes.join(" ")}
      transform={`translate(${box.x} ${box.y})`}
      style={card.accent?.solo === true ? ({ "--solo": card.accent.colour } as CSSProperties) : undefined}
      role="group"
      aria-label={card.title}
    >
      <rect className="card-body" width={box.width} height={box.height} rx={8} />
      <g
        className={isSelected(ix.selected, card.id, "card") ? "card-header card-header-selected" : "card-header"}
        {...headerControls}
      >
        <path className="card-header-bg" d={headerPath(box.width)} />
        {card.accent && <path className="card-accent-tint" d={headerPath(box.width)} style={{ fill: card.accent.colour }} />}
        {side !== undefined && side !== "after" && <path className="card-path card-path-before" d={headerPath(box.width)} />}
        {side !== undefined && side !== "before" && <path className="card-path card-path-after" d={headerPath(box.width)} />}
        {card.description !== undefined && <title>{`${card.title} — ${card.description}`}</title>}
        <text className="card-icon" x={14} y={HEADER_HEIGHT / 2}>{kindIcon(card.kind)}</text>
        <text className="card-title" x={28} y={HEADER_HEIGHT / 2}>{card.title}</text>
        <text className="card-kind" x={CARD_WIDTH - 12} y={HEADER_HEIGHT / 2} textAnchor="end">
          {card.hasNote ? "✎ " : ""}{kindName}
        </text>
      </g>
      {card.accent && (
        <rect className="card-stripe" x={0} y={8} width={7} height={Math.max(0, box.height - 16)} style={{ fill: card.accent.colour }} />
      )}
      <line className="card-divider" x1={0} x2={box.width} y1={HEADER_HEIGHT} y2={HEADER_HEIGHT} />
      {card.rows.map((row, index) => (
        <Row key={row.id} row={row} y={HEADER_HEIGHT + index * ROW_HEIGHT} ix={ix} />
      ))}
      {card.hiddenSymbols > 0 && (
        <text className="row-internal" x={28} y={internalY + ROW_HEIGHT / 2}>
          +{card.hiddenSymbols} internal
        </text>
      )}
    </g>
  );
}
