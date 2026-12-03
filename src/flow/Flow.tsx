import { useEffect, useMemo } from "react";
import type { KeyboardEvent, MouseEvent, ReactNode } from "react";
import { FloatingBar } from "../canvas/FloatingBar.tsx";
import { commitView, lensView } from "../canvas/derive.ts";
import { useViewport } from "../canvas/useViewport.ts";
import type { Lens } from "../highlight/lens.ts";
import type { Sel } from "../highlight/selection.ts";
import { shardNote } from "../issues/issues.ts";
import type { Commit, LoadedMap, NodeId } from "../model/types.ts";
import { selectionKindOf } from "../tree/treeRows.ts";
import { HEADER_H, LANE_W, flowSteps, layoutFlow, noCallsNote } from "./flow.ts";
import type { FlowRow } from "./flow.ts";
import "./flow.css";

const NO_STEPS = { steps: [], hidden: 0, orMore: false };
const MAX_NAME = 24;
const SELF_LOOP = 34;

interface FlowProps {
  map: LoadedMap;
  /** What the diagram starts from; null when nothing is pinned. */
  root: NodeId | null;
  pinnedId: NodeId | null;
  includeLibraries: boolean;
  commit: Commit | null;
  lens: Lens | null;
  /** Pins without ever unpinning. */
  onPin: (sel: Sel) => void;
  onMakeRoot: () => void;
  onClearAll: () => void;
  onEscape: () => void;
  overlay?: ReactNode;
}

function shortName(name: string): string {
  return name.length <= MAX_NAME ? name : `${name.slice(0, MAX_NAME - 1)}…`;
}

/** An arrow between two lifelines; a call inside one file loops out and back. */
function arrowPath({ x1, x2, y }: FlowRow): string {
  if (x1 !== x2) return `M${x1} ${y} H${x2}`;
  return `M${x1} ${y - 12} h${SELF_LOOP} v12 h${-SELF_LOOP}`;
}

function labelPlace({ x1, x2, y }: FlowRow): { x: number; y: number; anchor: "start" | "middle" } {
  if (x1 !== x2) return { x: (x1 + x2) / 2, y: y - 9, anchor: "middle" };
  return { x: x1 + SELF_LOOP + 6, y: y - 6, anchor: "start" };
}

function hiddenText(hidden: number, orMore: boolean): string | null {
  if (hidden === 0 && !orMore) return null;
  return `+${hidden.toLocaleString()}${orMore ? " or more" : ""} steps not shown`;
}

/** Sequence diagram of what an item calls: a lifeline per file, numbered arrows top to bottom. */
export function Flow({ map, root: wanted, pinnedId, includeLibraries, commit, lens, onPin, onMakeRoot, onClearAll, onEscape, overlay }: FlowProps) {
  // A pin that is not a node of the map (a tool group) has no flow.
  const root = wanted !== null && map.nodes.has(wanted) ? wanted : null;
  const result = useMemo(() => (root === null ? NO_STEPS : flowSteps(map, root, includeLibraries)), [map, root, includeLibraries]);
  const layout = useMemo(() => (root === null ? null : layoutFlow(map, root, result.steps)), [map, root, result]);
  const lit = useMemo(() => {
    const targets = new Set<NodeId>(result.steps.map((step) => step.to));
    if (lens !== null) return lensView(lens, map, targets)?.lit ?? null;
    if (commit !== null) return commitView(commit, map, targets).lit;
    return null;
  }, [result, lens, commit, map]);

  const viewport = useViewport();
  const { fit } = viewport;
  const measured = viewport.size.width > 0;
  const drawn = result.steps.length > 0 ? layout : null;
  useEffect(() => {
    if (measured && drawn !== null) fit(drawn);
  }, [drawn, measured, fit]);

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") onEscape();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onEscape]);

  const clearOnEmptyArea = (event: MouseEvent) => {
    if (event.target instanceof Element && !event.target.closest(".fl-step, .fl-head")) onClearAll();
  };
  const name = (id: NodeId) => map.nodes.get(id)?.name ?? id;
  const pin = (id: NodeId) => onPin({ id, kind: selectionKindOf(map.nodes.get(id)?.kind ?? "file") });
  /** What makes a piece of the drawing a button that pins `id`. */
  const pins = (id: NodeId, label: string) => ({
    role: "button",
    tabIndex: 0,
    "aria-pressed": pinnedId === id,
    "aria-label": label,
    onClick: () => pin(id),
    onKeyDown: (event: KeyboardEvent) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      pin(id);
    },
  });

  const message = () => {
    const unknown = noCallsNote(map);
    if (unknown !== undefined) return unknown;
    if (root === null) return "Pin an item to see its flow.";
    if (result.steps.length === 0) return "Nothing is called from here.";
    return null;
  };
  const empty = message();
  const partial = shardNote(map);
  const hidden = hiddenText(result.hidden, result.orMore);
  const notes = [root === null || result.steps.length === 0 ? null : `From ${name(root)}, ordered by where each call first appears in the source, not by run time.`, hidden, partial ?? null].filter((note) => note !== null);

  return (
    <div className="canvas-wrap fl-wrap">
      <div className="fl-notes" role="status">
        {notes.map((note) => <p key={note}>{note}</p>)}
      </div>
      <div ref={viewport.ref} className={viewport.panning ? "canvas-view panning" : "canvas-view"} onClick={clearOnEmptyArea} {...viewport.handlers}>
        {empty !== null && <p className="empty fl-empty">{empty}</p>}
        <svg width="100%" height="100%" role="group" aria-label="Flow">
          <defs>
            <marker id="fl-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M0 1 L10 5 L0 9 z" className="fl-head-arrow" />
            </marker>
          </defs>
          {drawn !== null && (
            <g transform={`translate(${viewport.transform.x} ${viewport.transform.y}) scale(${viewport.transform.k})`}>
              {drawn.lanes.map((lane) => {
                const laneId = lane.id;
                const props = laneId === null ? {} : { ...pins(laneId, `File ${lane.name}`), "data-flow-id": laneId };
                return (
                  <g key={lane.key}>
                    <line className="fl-life" x1={lane.x} x2={lane.x} y1={HEADER_H} y2={drawn.height} />
                    <g className={laneId !== null && laneId === pinnedId ? "fl-head row-selected" : "fl-head"} {...props}>
                      <title>{laneId === null ? lane.name : (map.nodes.get(laneId)?.path ?? lane.name)}</title>
                      <rect x={lane.x - LANE_W / 2 + 8} y={8} width={LANE_W - 16} height={28} rx={6} />
                      <text x={lane.x} y={22} textAnchor="middle">{shortName(lane.name)}</text>
                    </g>
                  </g>
                );
              })}
              {drawn.rows.map((row) => {
                const { step } = row;
                const label = labelPlace(row);
                const classes = ["fl-step"];
                if (step.back) classes.push("fl-back");
                if (step.to === pinnedId) classes.push("row-selected");
                if (lit !== null && !lit.has(step.to)) classes.push("dimmed");
                const description = `${name(step.from)} ${step.kind} ${name(step.to)}`;
                return (
                  <g key={step.n} className={classes.join(" ")} data-flow-id={step.to} {...pins(step.to, `Step ${step.n}: ${description}${step.back ? ", back" : ""}`)}>
                    <title>{description}</title>
                    <path className="fl-hit" d={arrowPath(row)} />
                    <path className="fl-line" d={arrowPath(row)} markerEnd="url(#fl-arrow)" />
                    <text x={label.x} y={label.y} textAnchor={label.anchor}>{label.anchor === "middle" ? shortName(row.label) : row.label}</text>
                  </g>
                );
              })}
            </g>
          )}
        </svg>
      </div>
      {overlay}
      <FloatingBar
        zoom={viewport.transform.k}
        onFit={() => drawn !== null && fit(drawn)}
        onZoomOut={() => viewport.zoomBy(-1)}
        onZoomIn={() => viewport.zoomBy(1)}
        onActualSize={viewport.actualSize}
      >
        <span className="bar-sep" aria-hidden="true" />
        <button type="button" disabled={pinnedId === null || pinnedId === root} onClick={onMakeRoot} title="Start the diagram from the pinned item">Make root</button>
      </FloatingBar>
    </div>
  );
}
