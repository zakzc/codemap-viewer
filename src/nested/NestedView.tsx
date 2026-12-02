import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent, MouseEvent, ReactNode } from "react";
import { childNodes } from "../canvas/cards.ts";
import { StatusPill } from "../canvas/StatusPill.tsx";
import { isRowDimmed, rowClasses } from "../canvas/interaction.ts";
import type { Interaction } from "../canvas/interaction.ts";
import { kindIcon, sideLabel } from "../canvas/Row.tsx";
import { useInteraction } from "../canvas/useInteraction.ts";
import { ROW_NOTICE_LIMIT } from "../canvas/view.ts";
import type { Selection, Sel } from "../highlight/selection.ts";
import type { Lens } from "../highlight/lens.ts";
import type { HighlightMode } from "../highlight/traverse.ts";
import { linkEdges } from "../model/sharding.ts";
import type { CodeNode, Commit, EdgeKind, LoadedMap, NodeId } from "../model/types.ts";
import { Breadcrumb } from "../tree/Breadcrumb.tsx";
import { keyAction } from "../tree/keys.ts";
import { litLibraryGroups, treeEdges } from "../tree/libraryLinks.ts";
import { buildTreeRows, selectionKindOf } from "../tree/treeRows.ts";
import type { TreeRowKind } from "../tree/treeRows.ts";
import { buildNestedBoxes, clickAction } from "./nestedBoxes.ts";
import type { NestedBox } from "./nestedBoxes.ts";
import "./nested.css";

const NO_HANDLER = () => {};
/** The part shown alone is drawn this much bigger. */
const FOCUS_ZOOM = 1.35;
const BOX_KINDS: ReadonlySet<string> = new Set(["project", "package", "directory", "file", "libraries", "library-group"]);
const ISOLATABLE: ReadonlySet<string> = new Set(["project", "package", "directory", "file"]);

interface NestedViewProps {
  map: LoadedMap;
  kinds: ReadonlySet<EdgeKind>;
  selection: Selection;
  mode: HighlightMode;
  commit: Commit | null;
  lens: Lens | null;
  includeLibraries: boolean;
  /** Nodes to leave out (Public only). */
  hide?: (node: CodeNode) => boolean;
  expanded: ReadonlySet<NodeId>;
  isolated: NodeId | null;
  reveal: { id: NodeId; token: number } | null;
  onToggle: (id: NodeId) => void;
  onIsolate: (id: NodeId | null) => void;
  onPin: (sel: Sel) => void;
  onClearAll: () => void;
  onEscape: () => void;
  onCollapseAll: () => void;
  onExpandLevel: (ids: NodeId[]) => void;
  barControls?: ReactNode;
  overlay?: ReactNode;
}

interface BoxContext {
  ix: Interaction;
  pinnedId: NodeId | null;
  tabKey: string | null;
  childCount: (id: NodeId) => number;
  /** A click: pins the box and shows only it. */
  onClickBox: (id: string, kind: TreeRowKind) => void;
  onToggle: (id: NodeId) => void;
  onIsolate: (id: NodeId) => void;
}

function BoxView({ box, ctx }: { box: NestedBox; ctx: BoxContext }) {
  const { row } = box;
  const { ix } = ctx;
  const side = ix.side.get(row.id);
  const degree = ix.degrees.get(row.id);
  const incoming = degree?.in ?? 0;
  const outgoing = degree?.out ?? 0;
  const linked = ix.connectedInside.get(row.id);
  const order = ix.order.get(row.id);
  const isBox = BOX_KINDS.has(row.kind);
  const classes = ["nest-box", ...rowClasses(side, isRowDimmed(row.id, ix.emphasised), ctx.pinnedId === row.id)];
  if (!isBox) classes.push("nest-chip");
  if (isBox && row.canExpand && !row.expanded) classes.push("nest-closed");
  const label = `${row.name}, ${row.kind}, ${outgoing} outgoing, ${incoming} incoming${sideLabel(side)}`;
  const marks = [order === undefined ? "" : `#${order}`, row.hasNote ? "✎" : "", ...row.badges, linked === undefined ? "" : `${linked} linked`].filter(Boolean).join(" ");
  const pin = (event: MouseEvent) => {
    event.stopPropagation();
    ctx.onClickBox(row.id, row.kind);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      ctx.onClickBox(row.id, row.kind);
    }
  };
  const closedCount = row.canExpand && !row.expanded ? ctx.childCount(row.id) : 0;
  return (
    <div
      className={classes.join(" ")}
      style={{ "--shade": box.level } as CSSProperties}
      role="treeitem"
      tabIndex={row.id === ctx.tabKey ? 0 : -1}
      data-row-id={row.id}
      aria-level={row.depth + 1}
      aria-expanded={row.canExpand ? row.expanded : undefined}
      aria-selected={ctx.pinnedId === row.id}
      aria-label={label}
      onClick={pin}
      onKeyDown={onKeyDown}
    >
      <span className="nest-label">
        {isBox && row.canExpand && (
          <button type="button" className="tree-chevron" tabIndex={-1} aria-hidden="true" onClick={(event) => { event.stopPropagation(); ctx.onToggle(row.id); }}>
            {row.expanded ? "▾" : "▸"}
          </button>
        )}
        {!isBox && <span aria-hidden="true">{kindIcon(row.kind === "libraries" || row.kind === "library-group" ? "tools" : row.kind)}</span>}
        {row.languageColour !== undefined && <span className="tree-lang" aria-hidden="true" style={{ background: row.languageColour }} />}
        <span className="nest-name" title={row.name}>{row.name}</span>
        {isBox && <span className="nest-kind">{row.kind}</span>}
        {closedCount > 0 && <span className="nest-kind">· {closedCount}</span>}
        {marks !== "" && <span className="nest-kind">{marks}</span>}
        {(incoming > 0 || outgoing > 0) && (
          <span className="tree-counts" aria-hidden="true"><span className="in">↓{incoming}</span> <span className="out">↑{outgoing}</span></span>
        )}
        {ISOLATABLE.has(row.kind) && (
          <button type="button" className="tree-isolate" tabIndex={-1} aria-label={`Show only ${row.name}`} title="Show only this" onClick={(event) => { event.stopPropagation(); ctx.onIsolate(row.id); }}>◎</button>
        )}
      </span>
      {row.kind === "file" && <span className="nest-doc" aria-hidden="true" />}
      {box.children.length > 0 && (
        <div role="group" className="nest-children">
          {box.children.map((child) => <BoxView key={child.row.id} box={child} ctx={ctx} />)}
        </div>
      )}
    </div>
  );
}

/** Containment as boxes inside boxes: every folder, file and symbol sits inside its parent, so the depth of the nesting can be read at a glance. */
export function NestedView({
  map, kinds, selection, mode, commit, lens, includeLibraries, hide, expanded, isolated, reveal,
  onToggle, onIsolate, onPin, onClearAll, onEscape, onCollapseAll, onExpandLevel, barControls, overlay,
}: NestedViewProps) {
  const rows = useMemo(() => buildTreeRows(map, expanded, { isolated, includeLibraries, hide }), [map, expanded, isolated, includeLibraries, hide]);
  const boxes = useMemo(() => buildNestedBoxes(rows), [rows]);
  const visible = useMemo(() => new Set<NodeId>(rows.map((row) => row.id)), [rows]);
  const collapsed = useMemo(() => new Set<NodeId>(rows.filter((row) => row.canExpand && !row.expanded).map((row) => row.id)), [rows]);
  const edges = useMemo(() => treeEdges(map, linkEdges(map), visible), [map, visible]);
  const { highlight, commit: commitView, lens: lensView, ix: base } = useInteraction({
    map, visible, collapsed, kinds, edges, selection, mode, commit, lens,
    handlers: { onPin, onToggle, onFocus: NO_HANDLER },
  });
  const emphasised = useMemo(() => litLibraryGroups(map, base.emphasised), [map, base.emphasised]);
  const ix: Interaction = { ...base, emphasised };

  const pinnedId = selection.pinned?.id ?? null;
  const scroller = useRef<HTMLDivElement>(null);
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const focusAfterRender = useRef(false);
  const tabKey = focusKey !== null && visible.has(focusKey) ? focusKey : (rows[0]?.id ?? null);

  const find = (id: string) => scroller.current?.querySelector<HTMLElement>(`[data-row-id="${CSS.escape(id)}"]`) ?? null;
  const showBox = (id: string) => {
    find(id)?.scrollIntoView({ block: "center", inline: "center" });
    setFocusKey(id);
  };

  // A pin kept from another view is centred when this one opens; later reveals (search, lenses, commits) once each.
  const handled = useRef(reveal?.token ?? 0);
  useEffect(() => {
    if (pinnedId !== null) showBox(pinnedId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (reveal === null || reveal.token === handled.current) return;
    handled.current = reveal.token;
    showBox(reveal.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reveal]);

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") onEscape();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onEscape]);

  useEffect(() => {
    if (!focusAfterRender.current || focusKey === null) return;
    focusAfterRender.current = false;
    find(focusKey)?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusKey]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const target = event.target;
    if (!(target instanceof HTMLElement) || target.dataset.rowId === undefined) return;
    const action = keyAction(event.key, rows, rows.findIndex((row) => row.id === target.dataset.rowId));
    if (action === null) return;
    event.preventDefault();
    if (action.type === "toggle") {
      onToggle(action.id);
      return;
    }
    focusAfterRender.current = true;
    find(action.id)?.scrollIntoView({ block: "nearest", inline: "nearest" });
    setFocusKey(action.id);
  };

  const clearOnEmptyArea = (event: MouseEvent) => {
    if (event.target instanceof Element && !event.target.closest("[data-row-id]")) onClearAll();
  };

  const ctx: BoxContext = {
    ix, pinnedId, tabKey,
    childCount: (id) => childNodes(map, id, hide).length,
    onClickBox: (id, kind) => {
      const action = clickAction(pinnedId, isolated, id, kind);
      if (action.pin) onPin({ id, kind: selectionKindOf(kind) });
      if (action.isolate) onIsolate(id);
    },
    onToggle,
    onIsolate,
  };
  const selected = ix.selected;
  const selectedName = selected === null ? null : (map.nodes.get(selected.id)?.name ?? selected.id);

  return (
    <div className="canvas-wrap tree-wrap">
      <div className="tree-view">
        {isolated !== null && (
          <div className="nest-back-bar">
            <button type="button" className="nest-back" onClick={() => onIsolate(null)} title="Back to the full view (Esc)">← Back</button>
            <span className="muted">Showing only this part. Click a box inside to go deeper.</span>
          </div>
        )}
        <Breadcrumb map={map} isolated={isolated} onIsolate={onIsolate} />
        {rows.length > ROW_NOTICE_LIMIT && (
          <div className="row-notice" role="status">
            {rows.length.toLocaleString()} boxes are open; closing some keeps this view responsive.
            <button type="button" onClick={onCollapseAll}>Collapse all</button>
          </div>
        )}
        <div ref={scroller} className="nested-scroll" style={isolated === null ? undefined : { zoom: FOCUS_ZOOM }} role="tree" aria-label="Nested view" onKeyDown={onKeyDown} onClick={clearOnEmptyArea}>
          {rows.length === 0 && <p className="empty">Nothing to show.</p>}
          <div className="nest-roots">
            {boxes.map((box) => <BoxView key={box.row.id} box={box} ctx={ctx} />)}
          </div>
        </div>
      </div>
      {overlay}
      <div className="floating-bar" role="toolbar" aria-label="Nested controls" onClick={(event) => event.stopPropagation()}>
        <button type="button" onClick={onCollapseAll} title="Back to the first view">Collapse all</button>
        <button type="button" onClick={() => onExpandLevel(rows.filter((row) => row.canExpand && !row.expanded).map((row) => row.id))} title="Open every box one level deeper">Expand one level</button>
        {barControls}
      </div>
      <StatusPill name={selectedName} pinned={selection.pinned !== null} result={highlight} commitText={lensView?.text ?? commitView?.text ?? null} />
    </div>
  );
}
