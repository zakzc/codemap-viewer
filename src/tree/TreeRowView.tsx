import { memo } from "react";
import type { KeyboardEvent } from "react";
import type { Side } from "../canvas/interaction.ts";
import { rowClasses } from "../canvas/interaction.ts";
import { sideLabel } from "../canvas/Row.tsx";
import { BASE_PAD, INDENT, LINE_X } from "./guides.ts";
import type { Guide } from "./guides.ts";
import { Icon } from "../sidebar/icons.tsx";
import { layerOf } from "../layers/layers.ts";
import type { NodeKind } from "../model/types.ts";
import { folderIconOf, selectionKindOf } from "./treeRows.ts";
import type { TreeRow } from "./treeRows.ts";

const ISOLATABLE = new Set(["project", "package", "directory", "file"]);

const FOLDER_TAGS: Record<string, string> = { project: "ROOT", package: "PKG", directory: "DIR", libraries: "LIBS", "library-group": "LIB" };

/** The tag after the name: ROOT / PKG / DIR for folders; the kind of a symbol, coloured by its layer (UI, logic, server). */
function tagFor(kind: string): { text: string; className: string } | null {
  const folder = FOLDER_TAGS[kind];
  if (folder !== undefined) return { text: folder, className: "tag-folder" };
  if (kind === "file") return null;
  const layer = layerOf(kind as NodeKind);
  return { text: kind, className: layer === undefined ? "tag-other" : `tag-${layer}` };
}

/** The extension of a file name, as a small badge ("ts", "py"); none for names without one. */
function extensionOf(name: string): string | null {
  const dot = name.lastIndexOf(".");
  return dot > 0 && dot < name.length - 1 ? name.slice(dot + 1).toLowerCase() : null;
}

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
  showDescription: boolean;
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
export const TreeRowView = memo(function TreeRowView({ row, showDescription, y, tabbable, guide, side, dimmed, pinned, incoming, outgoing, linked, order, onPin, onToggle, onIsolate }: TreeRowViewProps) {
  const label = `${row.name}, ${row.kind}, ${outgoing} outgoing, ${incoming} incoming${sideLabel(side)}`;
  const classes = ["tree-row", `kind-${row.kind}`, ...rowClasses(side, dimmed, pinned)];
  if (row.depth <= 1 && (row.kind === "project" || row.kind === "package")) classes.push("tree-top");
  const tag = tagFor(row.kind);
  const ext = row.kind === "file" ? extensionOf(row.name) : null;
  const folderIcon = folderIconOf(row);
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
      {row.sizeRatio !== undefined && <span className="tree-size" aria-hidden="true" style={{ width: `${Math.round(row.sizeRatio * 100)}%`, background: row.languageColour }} />}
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
      {folderIcon !== null && <span className="tree-folder" aria-hidden="true"><Icon name={folderIcon} /></span>}
      {row.languageColour !== undefined && ext === null && <span className="tree-lang" aria-hidden="true" style={{ background: row.languageColour }} />}
      {ext !== null && (
        <span className="tree-ext" aria-hidden="true" style={row.languageColour === undefined ? undefined : { "--lang": row.languageColour } as React.CSSProperties}>{ext}</span>
      )}
      <span className="tree-name" title={row.name}>{row.name}</span>
      {tag !== null && <span className={`tree-tag ${tag.className}`}>{tag.text}</span>}
      {marks !== "" && <span className="tree-marks">{marks}</span>}
      {showDescription && row.description !== undefined && <span className="tree-desc" title={row.description}>{row.description}</span>}
      <span className="tree-fill" />
      {row.detail !== undefined && <span className="tree-meta">{row.detail}</span>}
      {row.loc !== undefined && <span className="tree-meta">{row.loc} loc</span>}
      {(incoming > 0 || outgoing > 0) && (
        <span className="tree-counts" aria-hidden="true">
          {incoming > 0 && <span className="pill in" title="used by">↓{incoming}</span>}
          {outgoing > 0 && <span className="pill out" title="uses">↑{outgoing}</span>}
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
