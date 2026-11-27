import { commitFiles } from "../model/history.ts";
import type { Commit, LoadedMap, NodeId } from "../model/types.ts";

interface CommitPanelProps {
  map: LoadedMap;
  commit: Commit;
  onScrollTo: (id: NodeId) => void;
  onClose: () => void;
}

export function CommitPanel({ map, commit, onScrollTo, onClose }: CommitPanelProps) {
  const { present, missing } = commitFiles(commit, map.nodes);
  return (
    <aside className="side-panel" aria-label={`Commit ${commit.hash.slice(0, 7)}`}>
      <header className="panel-header">
        <div>
          <strong>{commit.subject}</strong>
          <div className="muted">{commit.hash.slice(0, 7)} · {commit.date.slice(0, 10)}</div>
        </div>
        <button type="button" className="link" aria-label="Close commit" onClick={onClose}>✕</button>
      </header>
      <div className="panel-body">
        <h3>Files changed ({present.length + missing.length})</h3>
        <ul>
          {present.map((id) => (
            <li key={id}>
              <button type="button" className="link" onClick={() => onScrollTo(id)}>
                {map.nodes.get(id)?.path ?? map.nodes.get(id)?.name ?? id}
              </button>
            </li>
          ))}
          {missing.map((id) => (
            <li key={id} className="muted" title="Not in the loaded map (deleted, ignored or in an unloaded shard)">
              {id.replace(/^file:/, "")}
            </li>
          ))}
        </ul>
        {missing.length > 0 && <p className="muted">{missing.length} not in the map.</p>}
      </div>
    </aside>
  );
}
