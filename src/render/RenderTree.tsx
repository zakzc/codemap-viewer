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
import { lineKey } from "../model/resolve.ts";
import type { CodeEdge, Commit, EdgeKind, LoadedMap, NodeId } from "../model/types.ts";
import { buildRenderGraph, initialRenderExpanded } from "./renderGraph.ts";
import type { RenderEdge, RenderNode } from "./renderGraph.ts";
import { NODE_HEIGHT, NODE_WIDTH } from "./renderLayout.ts";
import type { Point } from "./renderLayout.ts";
import { ROLE_COLOURS, ROLE_LABELS } from "./roles.ts";
import { useRenderLayout } from "./useRenderLayout.ts";
import "./render.css";

const NO_HANDLER = () => {};
type LineState = "normal" | "out" | "in" | "dim";
const LINE_ORDER: Record<LineState, number> = { dim: 0, normal: 1, out: 2, in: 2 };
const MAX_NAME = 22;

interface RenderTreeProps {
  map: LoadedMap;
  kinds: ReadonlySet<EdgeKind>;
  selection: Selection;
  mode: HighlightMode;
  commit: Commit | null;
  lens: Lens | null;
  includeLibraries: boolean;
  /** Open nodes; null = the first view. */
  expanded: ReadonlySet<NodeId> | null;
  reveal: { id: NodeId; token: number } | null;
  onToggle: (id: NodeId) => void;
  onPin: (sel: Sel) => void;
  onClearAll: () => void;
  onEscape: () => void;
  onCollapseAll: () => void;
  onExpandLevel: (ids: NodeId[]) => void;
  onExpandAll: () => void;
  barControls?: ReactNode;
  overlay?: ReactNode;
}

function shortName(name: string): string {
  return name.length <= MAX_NAME ? name : `${name.slice(0, MAX_NAME - 1)}…`;
}

function pathOf(points: readonly Point[]): string {
  return points.map((point, index) => `${index === 0 ? "M" : "L"}${point.x} ${point.y}`).join(" ");
}

function labelText(edge: RenderEdge): string {
  const parts: string[] = [...edge.labels];
  if (edge.count > 1) parts.push(`×${edge.count}`);
  return parts.join(" · ");
}

function asCodeEdge(edge: RenderEdge): CodeEdge {
  return { from: edge.from, to: edge.to, kind: edge.kind, count: edge.count };
}

/** What renders what, top to bottom, as a flow chart: nodes coloured by role, labelled `lazy` / `if` edges, shared nodes drawn once. */
export function RenderTree({
  map, kinds, selection, mode, commit, lens, includeLibraries, expanded, reveal,
  onToggle, onPin, onClearAll, onEscape, onCollapseAll, onExpandLevel, onExpandAll, barControls, overlay,
}: RenderTreeProps) {
  const open = useMemo(() => expanded ?? initialRenderExpanded(map, kinds, includeLibraries), [expanded, map, kinds, includeLibraries]);
  const graph = useMemo(() => buildRenderGraph(map, open, kinds, includeLibraries), [map, open, kinds, includeLibraries]);
  // Highlighting follows the whole chart, also through collapsed nodes.
  const full = useMemo(() => buildRenderGraph(map, "all", kinds, includeLibraries), [map, kinds, includeLibraries]);
  const fullIds = useMemo(() => new Set<NodeId>(full.nodes.map((node) => node.id)), [full]);
  const fullEdges = useMemo(() => full.edges.map(asCodeEdge), [full]);
  const collapsed = useMemo(() => new Set<NodeId>(graph.nodes.filter((node) => node.canExpand && !node.expanded).map((node) => node.id)), [graph]);

  const { highlight, commit: commitView, lens: lensView, ix } = useInteraction({
    map, visible: fullIds, collapsed, kinds, edges: fullEdges, selection, mode, commit, lens,
    handlers: { onPin, onToggle, onFocus: NO_HANDLER },
  });
  const { layout, error } = useRenderLayout(graph);
  const viewport = useViewport();
  const { fit, centerElement } = viewport;

  const wantsFit = useRef(true);
  useEffect(() => {
    wantsFit.current = true;
  }, [map, kinds, includeLibraries]);
  useEffect(() => {
    if (layout === null || !wantsFit.current) return;
    wantsFit.current = false;
    fit(layout);
  }, [layout, fit]);

  const pinnedId = selection.pinned?.id ?? null;
  const handled = useRef(0);
  const centerTarget = useRef<string | null>(null);
  const tryCenter = useCallback(() => {
    const target = centerTarget.current;
    if (target === null) return;
    const element = document.querySelector(`[data-node-id="${CSS.escape(target)}"]`);
    if (element === null) return;
    centerTarget.current = null;
    centerElement(element);
  }, [centerElement]);
  useEffect(() => {
    if (reveal === null || reveal.token === handled.current) return;
    const first = handled.current === 0;
    handled.current = reveal.token;
    if (first && reveal.id !== pinnedId) return;
    centerTarget.current = reveal.id;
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
    if (event.target instanceof Element && !event.target.closest(".rt-node")) onClearAll();
  };

  const lineState = (key: string): LineState => {
    if (highlight === null) return "normal";
    if (highlight.outgoing.has(key)) return "out";
    if (highlight.incoming.has(key)) return "in";
    return "dim";
  };
  const edges = graph.edges
    .map((edge) => ({ edge, key: lineKey(edge), route: layout?.routes.get(lineKey(edge)) }))
    .filter((item): item is { edge: RenderEdge; key: string; route: Point[] } => item.route !== undefined)
    .sort((a, b) => LINE_ORDER[lineState(a.key)] - LINE_ORDER[lineState(b.key)]);

  const selected = ix.selected;
  const selectedName = selected === null ? null : (map.nodes.get(selected.id)?.name ?? selected.id);

  const nodeView = (node: RenderNode) => {
    const box = layout?.boxes.get(node.id);
    if (box === undefined) return null;
    const side = ix.side.get(node.id);
    const degree = ix.degrees.get(node.id);
    const classes = ["rt-node", ...rowClasses(side, isRowDimmed(node.id, ix.emphasised), pinnedId === node.id)];
    const colour = ROLE_COLOURS[node.role];
    const order = ix.order.get(node.id);
    const pin = () => onPin({ id: node.id, kind: "row" });
    const onKeyDown = (event: KeyboardEvent<SVGGElement>) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        pin();
      } else if (event.key === "ArrowRight" && node.canExpand && !node.expanded) {
        event.preventDefault();
        onToggle(node.id);
      } else if (event.key === "ArrowLeft" && node.expanded) {
        event.preventDefault();
        onToggle(node.id);
      }
    };
    return (
      <g
        key={node.id}
        className={classes.join(" ")}
        transform={`translate(${box.x} ${box.y})`}
        data-node-id={node.id}
        role="button"
        tabIndex={0}
        aria-pressed={pinnedId === node.id}
        aria-expanded={node.canExpand ? node.expanded : undefined}
        aria-label={`${node.name}, ${ROLE_LABELS[node.role]}, ${degree?.out ?? 0} outgoing, ${degree?.in ?? 0} incoming${sideLabel(side)}`}
        onClick={pin}
        onKeyDown={onKeyDown}
      >
        <title>{node.name}</title>
        <rect className="rt-body" width={NODE_WIDTH} height={NODE_HEIGHT} rx={8} />
        <rect className="rt-tint" width={NODE_WIDTH} height={NODE_HEIGHT} rx={8} fill={colour} />
        <rect className="rt-stripe" width={6} height={NODE_HEIGHT} rx={3} fill={colour} />
        <text className="rt-name" x={16} y={19}>{shortName(node.name)}</text>
        <text className="rt-role" x={16} y={34}>{order === undefined ? ROLE_LABELS[node.role] : `#${order} · ${ROLE_LABELS[node.role]}`}</text>
        {node.canExpand && (
          <g
            className="rt-toggle"
            transform={`translate(${NODE_WIDTH / 2} ${NODE_HEIGHT})`}
            aria-hidden="true"
            onClick={(event) => {
              event.stopPropagation();
              onToggle(node.id);
            }}
          >
            <rect x={-16} y={-9} width={32} height={18} rx={9} />
            <text textAnchor="middle" y={4}>{node.expanded ? "−" : `+${node.childCount}`}</text>
          </g>
        )}
      </g>
    );
  };

  const empty = full.nodes.length === 0;
  return (
    <div className="canvas-wrap">
      <div ref={viewport.ref} className={viewport.panning ? "canvas-view panning" : "canvas-view"} onClick={clearOnEmptyArea} {...viewport.handlers}>
        {error && <div className="error" role="alert">{error}</div>}
        {empty && (
          <p className="empty">
            No render relationships with the current kinds. Turn on <strong>renders</strong>, <strong>calls</strong>, <strong>uses</strong> or <strong>reads</strong> in Kinds (bottom bar).
          </p>
        )}
        <svg width="100%" height="100%" role="group" aria-label="Render tree">
          <defs>
            {(["normal", "out", "in"] as const).map((state) => (
              <marker key={state} id={`rt-arrow-${state}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
                <path d="M0 1 L10 5 L0 9 z" className={`arrowhead arrowhead-${state}`} />
              </marker>
            ))}
          </defs>
          <g transform={`translate(${viewport.transform.x} ${viewport.transform.y}) scale(${viewport.transform.k})`}>
            <g className="rt-edges">
              {edges.map(({ edge, key, route }) => {
                const state = lineState(key);
                const mid = route[Math.floor(route.length / 2)];
                const text = labelText(edge);
                return (
                  <g key={key} className={`rt-edge rt-edge-${state}`}>
                    <title>{`${map.nodes.get(edge.from)?.name ?? edge.from} ${edge.kind} ${map.nodes.get(edge.to)?.name ?? edge.to}`}</title>
                    <path d={pathOf(route)} markerEnd={`url(#rt-arrow-${state === "dim" ? "normal" : state})`} />
                    {text !== "" && state !== "dim" && mid !== undefined && <text className="rt-label" x={mid.x + 6} y={mid.y - 4}>{text}</text>}
                  </g>
                );
              })}
            </g>
            {graph.nodes.map(nodeView)}
          </g>
        </svg>
      </div>
      {graph.nodes.length > ROW_NOTICE_LIMIT && (
        <div className="row-notice" role="status">
          {graph.nodes.length.toLocaleString()} nodes are open; collapsing some keeps this view smooth.
          <button type="button" onClick={onCollapseAll}>Collapse all</button>
        </div>
      )}
      {overlay}
      <FloatingBar
        zoom={viewport.transform.k}
        onFit={() => layout && fit(layout)}
        onZoomOut={() => viewport.zoomBy(-1)}
        onZoomIn={() => viewport.zoomBy(1)}
        onActualSize={viewport.actualSize}
        onCollapseAll={onCollapseAll}
        onExpandLevel={() => onExpandLevel(graph.nodes.filter((node) => node.canExpand && !node.expanded).map((node) => node.id))}
      >
        <button type="button" onClick={onExpandAll} title="Open every node">Expand all</button>
        {barControls}
      </FloatingBar>
      <StatusPill name={selectedName} pinned={selection.pinned !== null} result={highlight} commitText={lensView?.text ?? commitView?.text ?? null} />
    </div>
  );
}
