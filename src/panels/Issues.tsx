import { useMemo } from "react";
import { issuesFor, noLinksNote, shardNote } from "../issues/issues.ts";
import type { Issue, IssueKey, IssueSection } from "../issues/issues.ts";
import type { LoadedMap, NodeId } from "../model/types.ts";

const TITLES: Record<IssueKey, string> = {
  cycles: "Cycles",
  layers: "Against the layers",
  god: "God files",
  orphans: "Orphans",
  unstable: "Unstable packages",
  untested: "Untested files",
};

interface IssuesProps {
  map: LoadedMap;
  pinnedId: NodeId | null;
  onSelect: (id: NodeId) => void;
  onShowInDependencies: (id: NodeId) => void;
  onClose: () => void;
}

interface RowsProps extends Pick<IssuesProps, "map" | "pinnedId" | "onSelect" | "onShowInDependencies"> {
  section: IssueSection;
}

/** A row starts a new heading when its group differs from the one above. */
function headingFor(items: readonly Issue[], index: number): string | undefined {
  const group = items[index]?.group;
  return group === items[index - 1]?.group ? undefined : group;
}

function Rows({ section, map, pinnedId, onSelect, onShowInDependencies }: RowsProps) {
  if (section.total === 0) return <p className="muted">None found.</p>;
  const hidden = section.total - section.items.length;
  return (
    <ul className="issues">
      {section.items.map((issue, index) => {
        const heading = headingFor(section.items, index);
        return (
          <li key={`${issue.members.join(" ")}:${index}`}>
            {heading !== undefined && <div className="issue-group">{heading}</div>}
            <button type="button" className={issue.id === pinnedId ? "link current" : "link"} title={map.nodes.get(issue.id)?.path} onClick={() => onSelect(issue.id)}>
              {issue.text}
            </button>
            {issue.detail !== undefined && <span className="issue-detail muted">{issue.detail}</span>}
            {section.key === "cycles" && <button type="button" className="link small" onClick={() => onShowInDependencies(issue.id)}>Show in Dependencies</button>}
          </li>
        );
      })}
      {hidden > 0 && <li className="muted">+{hidden} more</li>}
    </ul>
  );
}

/** Right-hand list of design problems; a click pins the item and reveals it, the list stays open. */
export function Issues({ map, onClose, ...rows }: IssuesProps) {
  const unknown = useMemo(() => noLinksNote(map), [map]);
  const sections = useMemo(() => (unknown === undefined ? issuesFor(map) : []), [map, unknown]);
  const partial = shardNote(map);
  return (
    <aside className="side-panel" aria-label="Issues">
      <header className="panel-header">
        <strong>Issues</strong>
        <button type="button" className="link" aria-label="Close" onClick={onClose}>✕</button>
      </header>
      <div className="panel-body">
        {partial !== undefined && <p className="note">{partial}</p>}
        {unknown !== undefined && <p className="muted">{unknown}</p>}
        {sections.map((section) => (
          <section key={section.key}>
            <h3>{TITLES[section.key]} ({section.total})</h3>
            <Rows section={section} map={map} {...rows} />
          </section>
        ))}
      </div>
    </aside>
  );
}
