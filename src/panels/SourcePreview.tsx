import { useEffect, useMemo, useState } from "react";
import { colourLines } from "../model/syntax.ts";
import { CodeText } from "./CodeText.tsx";
import { pickRepoPath, projectKeyOf, readSourceLines } from "../tauri/commands.ts";
import type { SourceSlice } from "../tauri/commands.ts";
import type { CodeNode, LoadedMap } from "../model/types.ts";

/** A file without a range shows its first lines. */
const FILE_PREVIEW_LINES = 40;
const NO_SOURCE_KINDS = new Set(["project", "package", "directory", "external"]);

interface SourcePreviewProps {
  map: LoadedMap;
  node: CodeNode;
  repoPath: string | null;
  onRepoPath: (path: string | null) => void;
}

type Loaded = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; slice: SourceSlice };

export function SourcePreview({ map, node, repoPath, onRepoPath }: SourcePreviewProps) {
  const [loaded, setLoaded] = useState<Loaded>({ status: "loading" });
  const key = projectKeyOf(map);
  const path = node.path;
  const start = node.range?.start ?? 1;
  const end = node.range?.end ?? FILE_PREVIEW_LINES;
  const previewable = path !== undefined && !NO_SOURCE_KINDS.has(node.kind);

  useEffect(() => {
    if (!previewable || repoPath === null || path === undefined) return;
    let stale = false;
    setLoaded({ status: "loading" });
    readSourceLines(key, path, start, end).then((result) => {
      if (stale) return;
      setLoaded(result.ok ? { status: "ready", slice: result.value } : { status: "error", message: result.error });
    });
    return () => {
      stale = true;
    };
  }, [key, path, start, end, repoPath, previewable]);

  const rows = useMemo(() => (loaded.status === "ready" ? colourLines(loaded.slice.lines, path) : []), [loaded, path]);

  if (!previewable) return <p className="muted">No source for this item.</p>;
  if (repoPath === null) {
    return (
      <div>
        <p className="muted">Choose the folder of the analysed repo to preview its source.</p>
        <button
          type="button"
          onClick={async () => {
            const result = await pickRepoPath(key);
            if (result.ok && result.value !== null) onRepoPath(result.value);
          }}
        >
          Choose repo folder…
        </button>
      </div>
    );
  }
  if (loaded.status === "loading") return <p className="muted">Loading…</p>;
  if (loaded.status === "error") return <p className="error-text" role="alert">{loaded.message}</p>;

  const commit = map.manifest.project?.commit;
  return (
    <div>
      <pre className="source" aria-label={`Source of ${node.name}`}>
        {rows.map((tokens, index) => {
          const number = loaded.slice.startLine + index;
          const inRange = node.range !== undefined && number >= start && number <= end;
          return (
            <div key={number} className={inRange ? "source-line in-range" : "source-line"}>
              <span className="source-number">{number}</span>
              <CodeText tokens={tokens} />
            </div>
          );
        })}
      </pre>
      <p className="muted">
        Shown as on disk now{commit ? `; the map was generated at commit ${commit}` : ""}.
      </p>
    </div>
  );
}
