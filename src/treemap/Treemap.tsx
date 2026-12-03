import { useEffect, useMemo } from "react";
import type { KeyboardEvent, MouseEvent, ReactNode } from "react";
import { StatusPill } from "../canvas/StatusPill.tsx";
import { isRowDimmed, rowClasses } from "../canvas/interaction.ts";
import { sideLabel } from "../canvas/Row.tsx";
import { useInteraction } from "../canvas/useInteraction.ts";
import type { Lens } from "../highlight/lens.ts";
import type { Selection, Sel } from "../highlight/selection.ts";
import type { HighlightMode } from "../highlight/traverse.ts";
import { linkEdges } from "../model/sharding.ts";
import { languageColour, languageOfPath } from "../model/palette.ts";
import type { Commit, EdgeKind, LoadedMap, NodeId } from "../model/types.ts";
import { Breadcrumb } from "../tree/Breadcrumb.tsx";
import { treeEdges } from "../tree/libraryLinks.ts";
import { selectionKindOf } from "../tree/treeRows.ts";
import { hotspotScore } from "./hotspot.ts";
import { HEADER, buildTreemap, commitCounts, layoutTreemap } from "./treemap.ts";
import type { PlacedCell, TreemapColour } from "./treemap.ts";
import "./treemap.css";

const NO_HANDLER = () => {};
const WIDTH = 1200;
const HEIGHT = 720;
const MAX_DEPTH = 3;
const CHAR_WIDTH = 6.6;
const NEUTRAL = "var(--card)";

interface TreemapProps {
  map: LoadedMap;
  kinds: ReadonlySet<EdgeKind>;
  selection: Selection;
  mode: HighlightMode;
  commit: Commit | null;
  lens: Lens | null;
  root: NodeId | null;
  colour: TreemapColour;
  onDrill: (id: NodeId | null) => void;
  onColour: (colour: TreemapColour) => void;
  onPin: (sel: Sel) => void;
  onClearAll: () => void;
  onEscape: () => void;
  barControls?: ReactNode;
  overlay?: ReactNode;
}

/** The part of `text` that fits `width` pixels; empty when not even a few letters fit. */
export function fitLabel(text: string, width: number): string {
  const chars = Math.floor((width - 8) / CHAR_WIDTH);
  if (chars < 3) return "";
  return text.length <= chars ? text : `${text.slice(0, chars - 1)}…`;
}

/** The accent, stronger the closer `share` is to 1; nothing for 0. */
function accent(share: number): string {
  return share > 0 ? `color-mix(in srgb, var(--accent) ${Math.round(20 + 80 * share)}%, var(--card))` : NEUTRAL;
}

/** Fill of a file cell: its language colour, or an accent by number of commits or by hotspot score. */
export function fillOf(cell: PlacedCell, colour: TreemapColour, counts: ReadonlyMap<NodeId, number>, most: number, scores: ReadonlyMap<NodeId, number>): string {
  if (cell.kind !== "file") return NEUTRAL;
  if (colour === "changes") return accent(most === 0 ? 0 : (counts.get(cell.id) ?? 0) / most);
  if (colour === "hotspots") return accent(scores.get(cell.id) ?? 0);
  const language = languageOfPath(cell.path);
  return language === undefined ? NEUTRAL : languageColour(language);
}

/** Area = lines of code; folders hold their files; colour by language, by how often a file changed, or by hotspot. */
export function Treemap({
  map, kinds, selection, mode, commit, lens, root, colour, onDrill, onColour, onPin, onClearAll, onEscape, barControls, overlay,
}: TreemapProps) {
  const tree = useMemo(() => buildTreemap(map, root) ?? buildTreemap(map, null), [map, root]);
  const cells = useMemo(() => (tree === undefined ? [] : layoutTreemap(tree, { x: 0, y: 0, w: WIDTH, h: HEIGHT }, MAX_DEPTH)), [tree]);
  const counts = useMemo(() => commitCounts(map.manifest.history), [map]);
  const hasHistory = map.manifest.history.length > 0;
  const shown: TreemapColour = hasHistory ? colour : "language";
  const most = useMemo(() => Math.max(0, ...counts.values()), [counts]);
  const scores = useMemo(() => hotspotScore(map), [map]);

  const visible = useMemo(() => new Set<NodeId>(cells.map((cell) => cell.id)), [cells]);
  const collapsed = useMemo(() => new Set<NodeId>(cells.filter((cell) => cell.kind !== "file" && !cell.subdivided).map((cell) => cell.id)), [cells]);
  const edges = useMemo(() => treeEdges(map, linkEdges(map), visible), [map, visible]);
  const { highlight, commit: commitView, lens: lensView, ix } = useInteraction({
    map, visible, collapsed, kinds, edges, selection, mode, commit, lens,
    handlers: { onPin, onToggle: NO_HANDLER, onFocus: NO_HANDLER },
  });
  const pinnedId = selection.pinned?.id ?? null;

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") onEscape();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onEscape]);

  const clearOnEmptyArea = (event: MouseEvent) => {
    if (event.target instanceof Element && !event.target.closest(".tm-cell")) onClearAll();
  };

  const cellView = (cell: PlacedCell) => {
    const side = ix.side.get(cell.id);
    const degree = ix.degrees.get(cell.id);
    const isFile = cell.kind === "file";
    const classes = ["tm-cell", ...rowClasses(side, isRowDimmed(cell.id, ix.emphasised), pinnedId === cell.id)];
    classes.push(cell.subdivided ? "tm-folder" : "tm-leaf");
    const pin = () => onPin({ id: cell.id, kind: selectionKindOf(cell.kind) });
    const drill = () => onDrill(cell.id);
    const changes = counts.get(cell.id);
    const size = cell.loc === undefined ? "no size" : `${cell.loc.toLocaleString()} loc`;
    const score = shown === "hotspots" ? scores.get(cell.id) : undefined;
    const heat = score === undefined ? "" : `, hotspot score as high as or above ${Math.round(100 * score)}% of files`;
    const label = fitLabel(cell.name, cell.w);
    const showLabel = label !== "" && (cell.subdivided ? cell.h >= HEADER : cell.h >= 14);
    return (
      <g
        key={cell.id}
        className={classes.join(" ")}
        data-node-id={cell.id}
        role="button"
        tabIndex={0}
        aria-pressed={pinnedId === cell.id}
        aria-label={`${cell.name}, ${cell.kind}, ${size}, ${degree?.out ?? 0} outgoing, ${degree?.in ?? 0} incoming${sideLabel(side)}`}
        onClick={(event) => {
          event.stopPropagation();
          pin();
        }}
        onDoubleClick={isFile ? undefined : drill}
        onKeyDown={(event: KeyboardEvent<SVGGElement>) => {
          if (event.key !== "Enter" && event.key !== " ") return;
          event.preventDefault();
          if (event.shiftKey && !isFile) drill();
          else pin();
        }}
      >
        <title>{`${cell.name} (${cell.kind}): ${size}${isFile && hasHistory ? `, ${changes ?? 0} commits` : ""}${heat}${isFile ? "" : " — double-click to open"}`}</title>
        <rect x={cell.x} y={cell.y} width={cell.w} height={cell.h} rx={2} style={{ fill: cell.subdivided ? undefined : fillOf(cell, shown, counts, most, scores) }} />
        {showLabel && <text className="tm-label" x={cell.x + 4} y={cell.y + (cell.subdivided ? HEADER / 2 : 10)}>{label}</text>}
      </g>
    );
  };

  const selected = ix.selected;
  const selectedName = selected === null ? null : (map.nodes.get(selected.id)?.name ?? selected.id);
  const empty = cells.length === 0;
  return (
    <div className="canvas-wrap tree-wrap">
      <div className="tree-view">
        <Breadcrumb map={map} isolated={root} onIsolate={onDrill} />
        <div className="tm-scroll" onClick={clearOnEmptyArea}>
          {empty && <p className="empty">Nothing to size here: no files with <code>loc</code> were found.</p>}
          <svg className="tm-svg" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="xMidYMid meet" role="group" aria-label="Treemap">
            {cells.map(cellView)}
          </svg>
        </div>
      </div>
      {overlay}
      <div className="floating-bar" role="toolbar" aria-label="Treemap controls" onClick={(event) => event.stopPropagation()}>
        <fieldset className="mode-switch" aria-label="Colour by">
          <label><input type="radio" name="tm-colour" checked={shown === "language"} onChange={() => onColour("language")} />Language</label>
          <label title={hasHistory ? "Commits per file" : "This map has no history"}>
            <input type="radio" name="tm-colour" checked={shown === "changes"} disabled={!hasHistory} onChange={() => onColour("changes")} />Changes
          </label>
          <label title={hasHistory ? "Commits × (1 + files depending on it)" : "This map has no history"}>
            <input type="radio" name="tm-colour" checked={shown === "hotspots"} disabled={!hasHistory} onChange={() => onColour("hotspots")} />Hotspots
          </label>
        </fieldset>
        {barControls}
      </div>
      <StatusPill name={selectedName} pinned={selection.pinned !== null} result={highlight} commitText={lensView?.text ?? commitView?.text ?? null} />
    </div>
  );
}
