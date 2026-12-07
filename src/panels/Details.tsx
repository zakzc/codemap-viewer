import { useState } from "react";
import { commitsTouching } from "../model/history.ts";
import { hasUnloadedShards } from "../model/sharding.ts";
import type { CodeEdge, CodeNode, LoadedMap, NodeId } from "../model/types.ts";
import { openInEditor, projectKeyOf } from "../tauri/commands.ts";
import type { PeekTarget } from "../store/peek.ts";
import { Insights } from "./Insights.tsx";
import { Outline } from "./Outline.tsx";
import { SourcePreview } from "./SourcePreview.tsx";
import { Story } from "./Story.tsx";
import { TestLinks } from "./TestLinks.tsx";

const MAX_PER_GROUP = 8;

interface DetailsProps {
  map: LoadedMap;
  node: CodeNode;
  repoPath: string | null;
  onSelect: (id: NodeId) => void;
  onPeek: (target: PeekTarget) => void;
  onCommit: (hash: string) => void;
  onLoadPath: (id: NodeId) => void;
  onRepoPath: (path: string | null) => void;
  onClose: () => void;
}

function groupByKind(edges: readonly CodeEdge[]): [string, CodeEdge[]][] {
  const groups = new Map<string, CodeEdge[]>();
  for (const edge of edges) groups.set(edge.kind, [...(groups.get(edge.kind) ?? []), edge]);
  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b));
}

interface ConnectionsProps {
  title: string;
  edges: readonly CodeEdge[];
  other: (edge: CodeEdge) => NodeId;
  /** "user → used" for one connection. */
  describeLink: (otherName: string) => string;
  map: LoadedMap;
  canOpen: boolean;
  onSelect: (id: NodeId) => void;
  onOpenAt: (path: string, line: number) => void;
  onPeek: (target: PeekTarget) => void;
}

function Connections({ title, edges, other, describeLink, map, canOpen, onSelect, onOpenAt, onPeek }: ConnectionsProps) {
  if (edges.length === 0) return null;
  return (
    <section>
      <h3>{title} ({edges.length})</h3>
      {groupByKind(edges).map(([kind, group]) => (
        <div key={kind} className="conn-group">
          <div className="conn-kind">{kind}</div>
          <ul>
            {group.slice(0, MAX_PER_GROUP).map((edge, index) => {
              const id = other(edge);
              const target = map.nodes.get(id);
              return (
                <li key={`${id}:${index}`}>
                  {target ? (
                    <button type="button" className="link" onClick={() => onSelect(id)}>{target.name}</button>
                  ) : (
                    <span className="muted" title="Not in the loaded map">{id}</span>
                  )}
                  {edge.count !== undefined && edge.count > 1 && <span className="muted"> ×{edge.count}</span>}
                  {edge.at && canOpen && (
                    <button
                      type="button"
                      className="link small"
                      title={`Open ${edge.at.path}:${edge.at.line} in the editor`}
                      onClick={() => edge.at && onOpenAt(edge.at.path, edge.at.line)}
                    >
                      ↗ line {edge.at.line}
                    </button>
                  )}
                  <button type="button" className="link small" onClick={() => onPeek({ title: describeLink(target?.name ?? id), at: edge.at })}>Peek</button>
                </li>
              );
            })}
            {group.length > MAX_PER_GROUP && <li className="muted">+{group.length - MAX_PER_GROUP} more</li>}
          </ul>
        </div>
      ))}
    </section>
  );
}

export function Details({ map, node, repoPath, onSelect, onPeek, onCommit, onLoadPath, onRepoPath, onClose }: DetailsProps) {
  const [tab, setTab] = useState<"details" | "source">("details");
  const [editorError, setEditorError] = useState<string | null>(null);
  const key = projectKeyOf(map);
  const canOpen = repoPath !== null;
  const commits = commitsTouching(map.manifest.history, node.id, map.nodes, map.indexes, 5);
  const metrics = [
    node.metrics?.loc !== undefined ? `${node.metrics.loc} lines` : "",
    node.metrics?.fanIn !== undefined ? `${node.metrics.fanIn} in` : "",
    node.metrics?.fanOut !== undefined ? `${node.metrics.fanOut} out` : "",
  ].filter(Boolean);
  const badges = [...(node.tags ?? []), node.exported ? "exported" : "", node.meta?.lazy === true ? "lazy" : ""].filter(Boolean);

  const openAt = async (path: string, line: number) => {
    const result = await openInEditor(key, path, line);
    setEditorError(result.ok ? null : result.error);
  };

  return (
    <aside className="side-panel" aria-label={`Details of ${node.name}`}>
      <header className="panel-header">
        <div>
          <strong>{node.name}</strong> <span className="muted">{node.sourceKind ?? node.kind}</span>
        </div>
        <button type="button" className="link" aria-label="Close details" onClick={onClose}>✕</button>
      </header>
      <div className="tabs" role="tablist">
        {(["details", "source"] as const).map((name) => (
          <button
            key={name}
            type="button"
            role="tab"
            aria-selected={tab === name}
            className={tab === name ? "tab active" : "tab"}
            onClick={() => setTab(name)}
          >
            {name === "details" ? "Details" : "Source"}
          </button>
        ))}
      </div>
      {tab === "source" ? (
        <SourcePreview map={map} node={node} repoPath={repoPath} onRepoPath={onRepoPath} />
      ) : (
        <div className="panel-body">
          {node.kind === "component" && (
            <p>
              <button type="button" onClick={() => onLoadPath(node.id)}>Show load path</button>
            </p>
          )}
          {node.note && <p className="note">{node.note}</p>}
          {node.doc && <p className="doc">{node.doc}</p>}
          {node.path && (
            <p className="path">
              {node.path}
              {node.range ? `:${node.range.start}` : ""}
              {canOpen && (
                <button type="button" className="link small" onClick={() => node.path && openAt(node.path, node.range?.start ?? 1)}>
                  Open in editor
                </button>
              )}
            </p>
          )}
          {editorError && <p className="error-text" role="alert">{editorError}</p>}
          {!canOpen && node.path && <p className="muted">Set the repo folder in the Source tab to open files in the editor.</p>}
          {(metrics.length > 0 || badges.length > 0) && (
            <p className="muted">{[...metrics, ...badges].join(" · ")}</p>
          )}
          <Outline map={map} id={node.id} onSelect={onSelect} />
          <TestLinks map={map} id={node.id} onSelect={onSelect} />
          <Connections
            title="Outgoing"
            edges={map.indexes.outgoing.get(node.id) ?? []}
            other={(edge) => edge.to}
            describeLink={(name) => `${node.name} → ${name}`}
            onPeek={onPeek}
            map={map}
            canOpen={canOpen}
            onSelect={onSelect}
            onOpenAt={openAt}
          />
          {hasUnloadedShards(map) && <p className="muted">Some shards are not loaded: incoming connections cover loaded shards only.</p>}
          <Connections
            title="Incoming"
            edges={map.indexes.incoming.get(node.id) ?? []}
            other={(edge) => edge.from}
            describeLink={(name) => `${name} → ${node.name}`}
            onPeek={onPeek}
            map={map}
            canOpen={canOpen}
            onSelect={onSelect}
            onOpenAt={openAt}
          />
          <Insights map={map} node={node} repoPath={repoPath} />
          <Story map={map} id={node.id} onSelect={onSelect} onCommit={onCommit} />
          {commits.length > 0 && (
            <section>
              <h3>Recent commits</h3>
              <ul>
                {commits.map((commit) => (
                  <li key={commit.hash}>
                    <button type="button" className="link" onClick={() => onCommit(commit.hash)}>{commit.subject}</button>
                    <span className="muted"> {commit.hash.slice(0, 7)} · {commit.date.slice(0, 10)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </aside>
  );
}
