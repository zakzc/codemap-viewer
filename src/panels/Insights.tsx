import { useEffect, useMemo, useRef, useState } from "react";
import { claudeBrief } from "../insights/brief.ts";
import type { SourceBlock } from "../insights/brief.ts";
import { insightLines, insightsFor } from "../insights/insights.ts";
import type { CodeNode, LoadedMap } from "../model/types.ts";
import { projectKeyOf, readSourceLines } from "../tauri/commands.ts";

const SOURCE_LINES = 60;
const NO_SOURCE_KINDS: ReadonlySet<string> = new Set(["project", "package", "directory", "external"]);

interface InsightsProps {
  map: LoadedMap;
  node: CodeNode;
  repoPath: string | null;
}

type SourceState = { status: "off" } | { status: "loading" } | { status: "error"; message: string } | { status: "ready"; block: SourceBlock };

/** Facts about the pinned item (no AI) and a ready-to-paste text for Claude. Nothing is sent from here. */
export function Insights({ map, node, repoPath }: InsightsProps) {
  const insights = useMemo(() => insightsFor(node.id, map), [map, node.id]);
  const lines = useMemo(() => (insights === undefined ? [] : insightLines(insights)), [insights]);
  const [withSource, setWithSource] = useState(false);
  const [source, setSource] = useState<SourceState>({ status: "off" });
  const [copyNote, setCopyNote] = useState<string | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const path = node.path;
  const canSource = repoPath !== null && path !== undefined && !NO_SOURCE_KINDS.has(node.kind);
  const start = node.range?.start ?? 1;
  const key = projectKeyOf(map);

  useEffect(() => {
    if (!withSource || !canSource || path === undefined) {
      setSource({ status: "off" });
      return;
    }
    let stale = false;
    setSource({ status: "loading" });
    readSourceLines(key, path, start, start + SOURCE_LINES - 1).then((result) => {
      if (stale) return;
      if (!result.ok) setSource({ status: "error", message: result.error });
      else setSource({ status: "ready", block: { path, start: result.value.startLine, lines: result.value.lines.slice(0, SOURCE_LINES) } });
    });
    return () => {
      stale = true;
    };
  }, [withSource, canSource, key, path, start]);

  const brief = useMemo(
    () => (insights === undefined ? "" : claudeBrief(node.id, map, insights, source.status === "ready" ? source.block : undefined)),
    [insights, map, node.id, source],
  );
  if (insights === undefined) return null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(brief);
      setCopyNote("Copied.");
    } catch {
      box.current?.select();
      setCopyNote("Could not copy automatically; the text is selected, press ⌘C.");
    }
  };
  const sourceHint = canSource ? "" : "Needs a file or symbol and the repo folder (Source tab).";

  return (
    <>
      <section aria-label="Insights">
        <h3>Insights</h3>
        {lines.length === 0 ? <p className="muted">Nothing to say about this item yet.</p> : (
          <ul className="insight-list">
            {lines.map((line) => <li key={line}>{line}</li>)}
          </ul>
        )}
      </section>
      <section aria-label="Ask Claude">
        <h3>Ask Claude</h3>
        <p className="muted">Text to paste into Claude. Nothing is sent from here.</p>
        <label className="insight-source" title={sourceHint}>
          <input type="checkbox" checked={withSource && canSource} disabled={!canSource} onChange={(event) => setWithSource(event.target.checked)} />
          Include source preview (first {SOURCE_LINES} lines)
        </label>
        {source.status === "loading" && <p className="muted">Reading the source…</p>}
        {source.status === "error" && <p className="error-text" role="alert">Source not included: {source.message}</p>}
        <textarea ref={box} className="brief" readOnly rows={10} value={brief} aria-label="Text for Claude" onFocus={(event) => event.target.select()} />
        <p>
          <button type="button" onClick={copy}>Copy</button>
          {copyNote !== null && <span className="muted" role="status"> {copyNote}</span>}
        </p>
      </section>
    </>
  );
}
