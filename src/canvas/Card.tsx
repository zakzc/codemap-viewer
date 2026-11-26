import { CARD_WIDTH, HEADER_HEIGHT, ROW_HEIGHT } from "../layout/geometry.ts";
import type { Box } from "../layout/geometry.ts";
import type { CardModel } from "./cards.ts";
import { kindIcon, Row } from "./Row.tsx";

interface CardProps {
  card: CardModel;
  box: Box;
  focused: boolean;
  onToggle: (id: string) => void;
  onFocus: (id: string) => void;
}

function cardClass(card: CardModel, focused: boolean): string {
  if (card.kind === "tools") return "card card-library";
  return focused ? "card card-focused" : "card";
}

export function Card({ card, box, focused, onToggle, onFocus }: CardProps) {
  const library = card.kind === "tools";
  const internalY = HEADER_HEIGHT + card.rows.length * ROW_HEIGHT;
  return (
    <g
      className={cardClass(card, focused)}
      transform={`translate(${box.x} ${box.y})`}
      onClick={library ? undefined : () => onFocus(card.id)}
    >
      <rect className="card-body" width={box.width} height={box.height} rx={8} />
      <text className="card-icon" x={14} y={HEADER_HEIGHT / 2}>{kindIcon(card.kind)}</text>
      <text className="card-title" x={28} y={HEADER_HEIGHT / 2}>{card.title}</text>
      <text className="card-kind" x={CARD_WIDTH - 12} y={HEADER_HEIGHT / 2} textAnchor="end">
        {card.hasNote ? "✎ " : ""}{library ? "library" : card.kind}
      </text>
      <line className="card-divider" x1={0} x2={box.width} y1={HEADER_HEIGHT} y2={HEADER_HEIGHT} />
      {card.rows.map((row, index) => (
        <Row key={row.id} row={row} y={HEADER_HEIGHT + index * ROW_HEIGHT} onToggle={onToggle} />
      ))}
      {card.hiddenSymbols > 0 && (
        <text className="row-internal" x={28} y={internalY + ROW_HEIGHT / 2}>
          +{card.hiddenSymbols} internal
        </text>
      )}
    </g>
  );
}
