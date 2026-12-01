import { memo } from "react";
import type { KeyboardEvent } from "react";
import type { Side } from "../canvas/interaction.ts";
import { rowClasses } from "../canvas/interaction.ts";
import { sideLabel } from "../canvas/Row.tsx";
import { BASE_PAD, INDENT, LINE_X } from "./guides.ts";
import type { Guide } from "./guides.ts";
import { selectionKindOf } from "./treeRows.ts";
import type { TreeRow } from "./treeRows.ts";

const ISOLATABLE = new Set(["project", "package", "directory", "file"]);

const FILE_KINDS: ReadonlySet<string> = new Set(["project", "package", "directory", "file", "libraries", "library-group"]);

/** The connector lines of a `tree` listing: verticals of the ancestors that continue, and the ├── / └── of the row itself. */
export function Guides({ verticals, branch, depth, leaf }: { verticals: readonly boolean[]; branch: Guide["branch"]; depth: number; leaf: boolean }) {
  return (
    <>
      {verticals.map((on, index) => (on ? <span key={index} className="g-v" style={{ left: BASE_PAD + index * INDENT + LINE_X }} /> : null))}
      {branch !== null && (
        <span
          className={`g-b g-${branch}${leaf ? " g-leaf" : ""}`}
          style={{ left: BASE_PAD + (depth - 1) * INDENT + LINE_X }}
        />
      )}
    </>
  );
}

interface TreeRowViewProps {
  row: TreeRow;
  y: number;
  tabbable: boolean;
  guide: Guide;
  side: Side | undefined;
  dimmed: boolean;
  pinned: boolean;
  /** Visible lines into / out of the row (folders: rolled up from what they hold). */
  incoming: number;
  outgoing: number;
  /** Collapsed rows: underlying edges the highlighted lines stand for. */
  linked: number | undefined;
  /** Reading order in a feature or load path. */
  order: number | undefined;
  onPin: (id: string, kind: "row" | "card") => void;
  onToggle: (id: string) => void;
  onIsolate: (id: string) => void;
}

/** One line of the file tree. Memoised: it only re-renders when its own state changes. */
export const TreeRowView = memo(function TreeRowView({ row, y, tabbable, guide, side, dimmed, pinned, incoming, outgoing, linked, order, onPin, onToggle, onIsolate }: TreeRowViewProps) {
  const label = `${row.name}, ${row.kind}, ${outgoing} outgoing, ${incoming} incoming${sideLabel(side)}`;
  const classes = ["tree-row", ...rowClasses(side, dimmed, pinned)];
  const marks = [order === undefined ? "" : `#${order}`, row.hasNote ? "✎" : "", ...row.badges, linked === undefined ? "" : `${linked} linked`].filter(Boolean).join(" ");
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onPin(row.id, selectionKindOf(row.kind));
    }
  };
  return (
    <div
      className={classes.join(" ")}
      style={{ top: y, paddingLeft: BASE_PAD + row.depth * INDENT }}
      role="treeitem"
      tabIndex={tabbable ? 0 : -1}
      data-row-id={row.id}
      aria-level={row.depth + 1}
      aria-expanded={row.canExpand ? row.expanded : undefined}
      aria-selected={pinned}
      aria-label={label}
      onClick={() => onPin(row.id, selectionKindOf(row.kind))}
      onKeyDown={onKeyDown}
    >
      <Guides verticals={guide.verticals} branch={guide.branch} depth={row.depth} leaf={!row.canExpand} />
      {row.sizeRatio !== undefined && <span className="tree-size" aria-hidden="true" style={{ width: `${Math.round(row.sizeRatio * 100)}%` }} />}
      {row.canExpand ? (
        <button
          type="button"
          className="tree-chevron"
          tabIndex={-1}
          aria-hidden="true"
          onClick={(event) => {
            event.stopPropagation();
            onToggle(row.id);
          }}
        >
          {row.expanded ? "▾" : "▸"}
        </button>
      ) : (
        <span className="tree-chevron" aria-hidden="true" />
      )}
      {row.languageColour !== undefined && <span className="tree-lang" aria-hidden="true" style={{ background: row.languageColour }} />}
      <span className="tree-name" title={row.name}>{row.name}</span>
      {!FILE_KINDS.has(row.kind) && <span className="tree-meta">{row.kind}</span>}
      {marks !== "" && <span className="tree-marks">{marks}</span>}
      <span className="tree-fill" />
      {row.detail !== undefined && <span className="tree-meta">{row.detail}</span>}
      {row.loc !== undefined && <span className="tree-meta">{row.loc} loc</span>}
      {(incoming > 0 || outgoing > 0) && (
        <span className="tree-counts" aria-hidden="true">
          <span className="in" title="used by">↓{incoming}</span> <span className="out" title="uses">↑{outgoing}</span>
        </span>
      )}
      {ISOLATABLE.has(row.kind) && (
        <button
          type="button"
          className="tree-isolate"
          tabIndex={-1}
          aria-label={`Show only ${row.name}`}
          title="Show only this"
          onClick={(event) => {
            event.stopPropagation();
            onIsolate(row.id);
          }}
        >
          ◎
        </button>
      )}
    </div>
  );
});
