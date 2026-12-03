import { useMemo } from "react";
import { coChange, storyOf } from "../insights/story.ts";
import { shardNote } from "../issues/issues.ts";
import type { Commit, LoadedMap, NodeId } from "../model/types.ts";

interface StoryProps {
  map: LoadedMap;
  id: NodeId;
  onSelect: (id: NodeId) => void;
  onCommit: (hash: string) => void;
}

function CommitRow({ commit, label, onCommit }: { commit: Commit; label?: string; onCommit: (hash: string) => void }) {
  return (
    <li>
      {label !== undefined && <span className="muted">{label}: </span>}
      <button type="button" className="link" onClick={() => onCommit(commit.hash)}>{commit.subject}</button>
      <span className="muted"> {commit.date.slice(0, 10)}</span>
    </li>
  );
}

function Commits({ title, commits, onCommit }: { title: string; commits: readonly Commit[]; onCommit: (hash: string) => void }) {
  if (commits.length === 0) return null;
  return (
    <>
      <p className="muted">{title}</p>
      <ul>
        {commits.map((commit) => <CommitRow key={commit.hash} commit={commit} onCommit={onCommit} />)}
      </ul>
    </>
  );
}

/** What the history says about the pinned file or folder, and which files keep changing with it. */
export function Story({ map, id, onSelect, onCommit }: StoryProps) {
  const story = useMemo(() => storyOf(map, id), [map, id]);
  const coupled = useMemo(() => coChange(map, id), [map, id]);
  const partial = shardNote(map);
  return (
    <>
      {story !== undefined && (
        <section aria-label="Story">
          <h3>Story</h3>
          <p>{story.count} {story.count === 1 ? "commit" : "commits"}</p>
          {story.note !== undefined && <p className="muted">{story.note}</p>}
          {partial !== undefined && <p className="muted">{partial}</p>}
          <ul>
            <CommitRow label="First" commit={story.first} onCommit={onCommit} />
            <CommitRow label="Last" commit={story.last} onCommit={onCommit} />
          </ul>
          <p className="muted">{story.groups.map((group) => `${group.name} ${group.count}`).join(" · ")}</p>
          <Commits title="Touching most files" commits={story.biggest} onCommit={onCommit} />
          <Commits title="Saying why" commits={story.why} onCommit={onCommit} />
        </section>
      )}
      {coupled.length > 0 && (
        <section aria-label="Changes together with">
          <h3>Changes together with</h3>
          {partial !== undefined && <p className="muted">{partial}</p>}
          <ul>
            {coupled.map((item) => (
              <li key={item.id}>
                <button type="button" className="link" title={map.nodes.get(item.id)?.path} onClick={() => onSelect(item.id)}>{map.nodes.get(item.id)?.name ?? item.id}</button>
                <span className="muted"> {item.shared} shared commits{item.linked ? "" : " · no link in the map"}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
