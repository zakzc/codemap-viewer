import { useCallback, useEffect, useMemo, useRef } from "react";
import type { KeyboardEvent, MouseEvent, ReactNode } from "react";
import { FloatingBar } from "../canvas/FloatingBar.tsx";
import { StatusPill } from "../canvas/StatusPill.tsx";
import { isRowDimmed, rowClasses } from "../canvas/interaction.ts";
import { sideLabel } from "../canvas/Row.tsx";
import { useInteraction } from "../canvas/useInteraction.ts";
import { useViewport } from "../canvas/useViewport.ts";
import { ROW_NOTICE_LIMIT } from "../canvas/view.ts";
import type { Lens } from "../highlight/lens.ts";
import type { Selection, Sel } from "../highlight/selection.ts";
import type { HighlightMode } from "../highlight/traverse.ts";
import { nearestVisible } from "../model/resolve.ts";
import type { Commit, EdgeKind, LoadedMap, NodeId } from "../model/types.ts";
import { selectionKindOf } from "../tree/treeRows.ts";
import { DEP_LEVELS, arcEdges, arcItems, arcLayout, arcNodeIds, cycleIds } from "./arcs.ts";
import type { ArcItem, DepLevel } from "./arcs.ts";
import "./deps.css";

const NO_HANDLER = () => {};
const NO_IDS: ReadonlySet<NodeId> = new Set();
type LineState = "normal" | "out" | "in" | "dim";
const LINE_ORDER: Record<LineState, number> = { dim: 0, normal: 1, out: 2, in: 2 };
const MAX_LABEL = 26;

interface DependenciesProps {
  map: LoadedMap;
  kinds: ReadonlySet<EdgeKind>;
  selection: Selection;
  mode: HighlightMode;
  commit: Commit | null;
  lens: Lens | null;
  includeLibraries: boolean;
  level: DepLevel;
  reveal: { id: NodeId; token: number } | null;
  onLevel: (level: DepLevel) => void;
  /** Flips `imports` in the kind filter (the same one the Kinds menu edits). */
  onToggleImports: () => void;
  onPin: (sel: Sel) => void;
  onClearAll: () => void;
  onEscape: () => void;
  barControls?: ReactNode;
  overlay?: ReactNode;
}

/** Which way an arrow key moves along the axis; 0 = not an axis key. */
function axisStep(key: string): number {
  if (key === "ArrowRight" || key === "ArrowDown") return 1;
  if (key === "ArrowLeft" || key === "ArrowUp") return -1;
  return 0;
}

function arrowFor(state: LineState, cycle: boolean): "normal" | "out" | "in" | "cycle" {
  if (cycle) return "cycle";
  if (state === "dim") return "normal";
  return state;
}

function shortName(name: string): string {
  return name.length <= MAX_LABEL ? name : `${name.slice(0, MAX_LABEL - 1)}…`;
}

/** Arc diagram: items on one axis in tree order (size = used by), an arc per dependency above it; cycles in the accent colour. */
export function Dependencies({
  map, kinds, selection, mode, commit, lens, includeLibraries, level, reveal,
  onLevel, onToggleImports, onPin, onClearAll, onEscape, barControls, overlay,
}: DependenciesProps) {
  const ids = useMemo(() => arcNodeIds(map, level, includeLibraries), [map, level, includeLibraries]);
  const idSet = useMemo(() => new Set<NodeId>(ids), [ids]);
  const edges = useMemo(() => arcEdges(map, idSet), [map, idSet]);
  const { lines, highlight, commit: commitView, lens: lensView, ix } = useInteraction({
    map, visible: idSet, collapsed: NO_IDS, kinds, edges, selection, mode, commit, lens,
    handlers: { onPin, onToggle: NO_HANDLER, onFocus: NO_HANDLER },
  });
  const items = useMemo(() => arcItems(map, ids, lines), [map, ids, lines]);
  const cycles = useMemo(() => cycleIds(lines), [lines]);
  const layout = useMemo(() => arcLayout(items, lines, cycles), [items, lines, cycles]);

  const viewport = useViewport();
  const { fit, centerElement } = viewport;
  const wantsFit = useRef(true);
  useEffect(() => {
    wantsFit.current = true;
  }, [map, level, includeLibraries]);
  useEffect(() => {
    if (!wantsFit.current || layout.width === 0) return;
    wantsFit.current = false;
    fit(layout);
  }, [layout, fit]);

  const pinnedId = selection.pinned?.id ?? null;
  const handled = useRef(0);
  const centerTarget = useRef<string | null>(null);
  const tryCenter = useCallback(() => {
    const target = centerTarget.current;
    if (target === null) return;
    const element = document.querySelector(`[data-item-id="${CSS.escape(target)}"]`);
    if (element === null) return;
    centerTarget.current = null;
    centerElement(element);
  }, [centerElement]);
  useEffect(() => {
    if (reveal === null || reveal.token === handled.current) return;
    const first = handled.current === 0;
    handled.current = reveal.token;
    if (first && reveal.id !== pinnedId) return;
    centerTarget.current = nearestVisible(reveal.id, map.indexes, idSet);
    tryCenter();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reveal]);
  useEffect(tryCenter, [layout, tryCenter]);

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") onEscape();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onEscape]);

  const clearOnEmptyArea = (event: MouseEvent) => {
    if (event.target instanceof Element && !event.target.closest(".dp-item")) onClearAll();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const target = event.target;
    if (!(target instanceof HTMLElement) || target.dataset.itemId === undefined) return;
    const at = items.findIndex((item) => item.id === target.dataset.itemId);
    const step = axisStep(event.key);
    if (step === 0) return;
    event.preventDefault();
    const next = items[Math.max(0, Math.min(items.length - 1, at + step))];
    if (next === undefined) return;
    const element = document.querySelector<HTMLElement>(`[data-item-id="${CSS.escape(next.id)}"]`);
    element?.focus();
  };

  const lineState = (key: string): LineState => {
    if (highlight === null) return "normal";
    if (highlight.outgoing.has(key)) return "out";
    if (highlight.incoming.has(key)) return "in";
    return "dim";
  };
  const arcs = [...layout.arcs].sort((a, b) => LINE_ORDER[lineState(a.key)] - LINE_ORDER[lineState(b.key)]);
  const selected = ix.selected;
  const selectedName = selected === null ? null : (map.nodes.get(selected.id)?.name ?? selected.id);
  const importsOn = kinds.has("imports");

  const itemView = (item: ArcItem) => {
    const place = layout.positions.get(item.id);
    if (place === undefined) return null;
    const side = ix.side.get(item.id);
    const degree = ix.degrees.get(item.id);
    const classes = ["dp-item", ...rowClasses(side, isRowDimmed(item.id, ix.emphasised), pinnedId === item.id)];
    if (item.inCycle) classes.push("dp-cycle");
    const pin = () => onPin({ id: item.id, kind: selectionKindOf(item.kind) });
    return (
      <g
        key={item.id}
        className={classes.join(" ")}
        transform={`translate(${place.x} ${layout.axisY})`}
        data-item-id={item.id}
        role="button"
        tabIndex={0}
        aria-pressed={pinnedId === item.id}
        aria-label={`${item.name}, ${item.kind}, ${degree?.out ?? 0} outgoing, ${degree?.in ?? 0} incoming${item.inCycle ? ", in a cycle" : ""}${sideLabel(side)}`}
        onClick={pin}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            pin();
          }
        }}
      >
        <title>{`${item.name} (${item.kind}): used by ${item.fanIn}, uses ${item.fanOut}${item.inCycle ? ", in a cycle" : ""}`}</title>
        <circle r={place.r} />
        <text className="dp-label" transform={`translate(0 ${place.r + 10}) rotate(50)`}>{shortName(item.name)}</text>
      </g>
    );
  };

  return (
    <div className="canvas-wrap">
      <div ref={viewport.ref} className={viewport.panning ? "canvas-view panning" : "canvas-view"} onClick={clearOnEmptyArea} onKeyDown={onKeyDown} {...viewport.handlers}>
        {items.length === 0 && <p className="empty">Nothing to show at this level. Try another level, or open a map with {level}s.</p>}
        <svg width="100%" height="100%" role="group" aria-label="Dependencies">
          <defs>
            {(["normal", "out", "in", "cycle"] as const).map((state) => (
              <marker key={state} id={`dp-arrow-${state}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M0 1 L10 5 L0 9 z" className={`arrowhead arrowhead-${state}`} />
              </marker>
            ))}
          </defs>
          <g transform={`translate(${viewport.transform.x} ${viewport.transform.y}) scale(${viewport.transform.k})`}>
            {layout.width > 0 && <line className="dp-axis" x1={0} x2={layout.width} y1={layout.axisY} y2={layout.axisY} />}
            <g className="dp-arcs">
              {arcs.map((arc) => {
                const state = lineState(arc.key);
                const cycle = arc.inCycle && state === "normal";
                const marker = arrowFor(state, cycle);
                return (
                  <g key={arc.key} className={`dp-arc dp-arc-${state}${cycle ? " dp-arc-cycle" : ""}`}>
                    <title>{`${map.nodes.get(arc.from)?.name ?? arc.from} ${arc.kind} ${map.nodes.get(arc.to)?.name ?? arc.to}${arc.count > 1 ? ` ×${arc.count}` : ""}${arc.inCycle ? " (in a cycle)" : ""}`}</title>
                    <path d={arc.d} strokeWidth={arc.thickness} markerEnd={`url(#dp-arrow-${marker})`} />
                  </g>
                );
              })}
            </g>
            {items.map(itemView)}
          </g>
        </svg>
      </div>
      {items.length > ROW_NOTICE_LIMIT && (
        <div className="row-notice" role="status">
          {items.length.toLocaleString()} items on the axis; a coarser level (Directory or Package) is easier to read.
        </div>
      )}
      {overlay}
      <FloatingBar
        zoom={viewport.transform.k}
        onFit={() => fit(layout)}
        onZoomOut={() => viewport.zoomBy(-1)}
        onZoomIn={() => viewport.zoomBy(1)}
        onActualSize={viewport.actualSize}
      >
        <span className="bar-sep" aria-hidden="true" />
        <fieldset className="mode-switch" aria-label="Level">
          {DEP_LEVELS.map((entry) => (
            <label key={entry.id}>
              <input type="radio" name="dep-level" checked={level === entry.id} onChange={() => onLevel(entry.id)} />
              {entry.label}
            </label>
          ))}
        </fieldset>
        <button type="button" aria-pressed={importsOn} onClick={onToggleImports} title="Show or hide the imports (the same switch as Kinds → imports)">Imports</button>
        {barControls}
      </FloatingBar>
      <StatusPill name={selectedName} pinned={selection.pinned !== null} result={highlight} commitText={lensView?.text ?? commitView?.text ?? null} />
    </div>
  );
}
