import { useEffect, useMemo, useRef } from "react";
import type { MouseEvent } from "react";
import { Card } from "../canvas/Card.tsx";
import { FloatingBar } from "../canvas/FloatingBar.tsx";
import { lineShapes, visibleRowIds } from "../canvas/lines.ts";
import { RelationshipLines } from "../canvas/RelationshipLines.tsx";
import { StatusPill } from "../canvas/StatusPill.tsx";
import { useInteraction } from "../canvas/useInteraction.ts";
import { useViewport } from "../canvas/useViewport.ts";
import { zoomLevel } from "../canvas/view.ts";
import type { HighlightMode } from "../highlight/traverse.ts";
import { EDGE_KINDS } from "../model/types.ts";
import { DiveColourCode } from "../panels/ColourCode.tsx";
import { Icon } from "../sidebar/icons.tsx";
import type { EdgeKind, LoadedMap, NodeId } from "../model/types.ts";
import { layoutDive } from "./diveLayout.ts";
import type { DiveModel } from "./diveModel.ts";
import { diveTypesIn } from "./diveTypes.ts";
import "./dive.css";

interface DiveViewProps {
  map: LoadedMap;
  model: DiveModel;
  /** Names of the components dived through, the shown one last. */
  trail: string[];
  pinned: NodeId | null;
  mode: HighlightMode;
  /** A row to pin or unpin; null clears. */
  onPin: (id: NodeId | null) => void;
  onBack: () => void;
  /** The sidebar's Color code button is on. */
  legendOpen: boolean;
  /** The eye on an outside component row. */
  onDive: (id: NodeId) => void;
}

const ALL_KINDS: ReadonlySet<EdgeKind> = new Set(EDGE_KINDS);
const NOTHING: ReadonlySet<NodeId> = new Set();
const ignore = () => {};

/** Inside one component: its rows, what uses it and what it uses. Esc is handled by the canvas underneath. */
export function DiveView({ map, model, trail, pinned, mode, legendOpen, onPin, onBack, onDive }: DiveViewProps) {
  const viewport = useViewport();
  const { cards } = model;
  const layout = useMemo(() => layoutDive(cards), [cards]);
  const visible = useMemo(() => visibleRowIds(cards), [cards]);
  const selection = useMemo(() => ({ pinned: pinned === null ? null : ({ id: pinned, kind: "row" } as const) }), [pinned]);
  const { lines, highlight, ix } = useInteraction({
    map, visible, collapsed: NOTHING, kinds: ALL_KINDS, edges: model.edges, selection, mode, commit: null, lens: null,
    handlers: { onPin: (sel) => onPin(sel.id), onToggle: ignore, onFocus: ignore, onDive },
  });
  const shapes = lineShapes(lines, cards, layout.boxes, { withinCard: true, keepDirection: true });

  const { fit, size } = viewport;
  const fitted = useRef(false);
  useEffect(() => {
    if (fitted.current || size.width === 0) return;
    fitted.current = true;
    fit(layout);
  }, [size, layout, fit]);

  const back = useRef<HTMLButtonElement>(null);
  useEffect(() => back.current?.focus(), []);

  const clearOnEmptyArea = (event: MouseEvent) => {
    if (event.target instanceof Element && !event.target.closest(".card")) onPin(null);
  };

  const own = layout.boxes.get(`dive:${model.componentId}`);
  const pinnedName = cards.flatMap((card) => card.rows).find((row) => row.id === pinned)?.name ?? null;

  return (
    <section className="dive" aria-label={`Inside ${trail[trail.length - 1]}`}>
      <nav className="dive-bar">
        <button type="button" className="dive-back" ref={back} onClick={onBack} aria-label="Back" title="Back">
          <Icon name="arrow-left" />
        </button>
        <span className="dive-trail">Inside <strong>{trail.join(" › ")}</strong></span>
      </nav>
      <div className="canvas-wrap">
        <div
          ref={viewport.ref}
          className={`canvas-view zoom-${zoomLevel(viewport.transform.k)}${viewport.panning ? " panning" : ""}`}
          onClick={clearOnEmptyArea}
          {...viewport.handlers}
        >
          <svg width="100%" height="100%" role="group" aria-label="Component internals">
            <g transform={`translate(${viewport.transform.x} ${viewport.transform.y}) scale(${viewport.transform.k})`}>
              <RelationshipLines shapes={shapes} highlight={highlight} markerPrefix="dive-arrow" />
              {cards.map((card) => {
                const box = layout.boxes.get(card.id);
                return box ? <Card key={card.id} card={card} box={box} focused={false} passive dived={card.column === "component"} ix={ix} /> : null;
              })}
              {model.message !== undefined && own !== undefined && (
                <text className="dive-message" x={own.x} y={own.y + own.height + 14}>{model.message}</text>
              )}
            </g>
          </svg>
        </div>
        {legendOpen && <DiveColourCode types={diveTypesIn(cards)} />}
        <FloatingBar
          zoom={viewport.transform.k}
          onFit={() => fit(layout)}
          onZoomOut={() => viewport.zoomBy(-1)}
          onZoomIn={() => viewport.zoomBy(1)}
          onActualSize={viewport.actualSize}
        />
        <StatusPill name={pinnedName} pinned={pinnedName !== null} result={highlight} commitText={null} />
      </div>
    </section>
  );
}
