import { breadcrumb } from "./treeRows.ts";
import type { LoadedMap, NodeId } from "../model/types.ts";

interface BreadcrumbProps {
  map: LoadedMap;
  isolated: NodeId | null;
  onIsolate: (id: NodeId | null) => void;
}

/** `project › package › folder ✕` above an isolated subtree; the first step and ✕ show the whole map again. */
export function Breadcrumb({ map, isolated, onIsolate }: BreadcrumbProps) {
  const crumbs = isolated === null ? [] : breadcrumb(map, isolated);
  if (crumbs.length === 0) return null;
  return (
    <nav className="tree-crumbs" aria-label="Isolated subtree">
      {crumbs.map((crumb, index) => (
        <span key={crumb.id}>
          {index > 0 && <span className="muted"> › </span>}
          {index === crumbs.length - 1 ? <strong>{crumb.name}</strong> : (
            <button type="button" className="link" onClick={() => onIsolate(index === 0 ? null : crumb.id)}>{crumb.name}</button>
          )}
        </span>
      ))}
      <button type="button" className="link" aria-label="Show everything" title="Show everything" onClick={() => onIsolate(null)}>✕</button>
    </nav>
  );
}
