import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { searchCommits } from "../model/history.ts";
import { searchNodes } from "../model/search.ts";
import type { Commit, LoadedMap, NodeId } from "../model/types.ts";

interface SearchProps {
  map: LoadedMap;
  onPickNode: (id: NodeId) => void;
  onPickCommit: (hash: string) => void;
}

type Item =
  | { type: "node"; key: string; id: NodeId; label: string; detail: string }
  | { type: "commit"; key: string; commit: Commit; label: string; detail: string };

function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
}

export function Search({ map, onPickNode, onPickCommit }: SearchProps) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  const { nodes, commits } = useMemo(() => {
    const nodeItems: Item[] = searchNodes(map, query).map(({ node }) => ({
      type: "node",
      key: `n:${node.id}`,
      id: node.id,
      label: node.name,
      detail: node.path ?? node.kind,
    }));
    const commitItems: Item[] = searchCommits(map.manifest.history, query).map((commit) => ({
      type: "commit",
      key: `c:${commit.hash}`,
      commit,
      label: commit.subject,
      detail: `${commit.hash.slice(0, 7)} · ${commit.date.slice(0, 10)} · ${commit.files.length} files`,
    }));
    return { nodes: nodeItems, commits: commitItems };
  }, [map, query]);
  const items = [...nodes, ...commits];

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      const shortcut = (event.key === "k" && (event.metaKey || event.ctrlKey)) || (event.key === "/" && !isTyping(event.target));
      if (!shortcut) return;
      event.preventDefault();
      input.current?.focus();
      setOpen(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const pick = (item: Item) => {
    if (item.type === "node") onPickNode(item.id);
    else onPickCommit(item.commit.hash);
    setOpen(false);
    input.current?.blur();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((index) => (items.length === 0 ? 0 : (index + step + items.length) % items.length));
    } else if (event.key === "Enter") {
      const item = items[active];
      if (item) pick(item);
    } else if (event.key === "Escape") {
      event.stopPropagation();
      setOpen(false);
      input.current?.blur();
    }
  };

  const hasQuery = query.trim() !== "";
  const noHistory = map.manifest.history.length === 0;
  const renderGroup = (title: string, group: Item[], offset: number) =>
    group.length > 0 && (
      <li role="presentation" key={title}>
        <div className="search-group">{title}</div>
        <ul role="presentation">
          {group.map((item, index) => (
            <li
              key={item.key}
              id={`search-option-${offset + index}`}
              role="option"
              aria-selected={offset + index === active}
              className={offset + index === active ? "search-item active" : "search-item"}
              onMouseDown={(event) => {
                event.preventDefault();
                pick(item);
              }}
              onMouseEnter={() => setActive(offset + index)}
            >
              <span className="search-label">{item.label}</span>
              <span className="search-detail">{item.detail}</span>
            </li>
          ))}
        </ul>
      </li>
    );

  return (
    <div className="search">
      <input
        ref={input}
        type="search"
        role="combobox"
        aria-expanded={open && hasQuery}
        aria-controls="search-results"
        aria-activedescendant={items.length > 0 ? `search-option-${active}` : undefined}
        aria-label="Search code and commits"
        placeholder="Search code and commits ( / )"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      {open && hasQuery && (
        <ul id="search-results" className="search-results" role="listbox">
          {renderGroup("Code", nodes, 0)}
          {renderGroup("Commits", commits, nodes.length)}
          {items.length === 0 && <li className="search-empty" role="presentation">No matches</li>}
          {noHistory && <li className="search-empty" role="presentation">This map has no commit history</li>}
        </ul>
      )}
    </div>
  );
}
