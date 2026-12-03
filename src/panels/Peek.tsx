import { useEffect, useState } from "react";
import { peekLines, peekRange } from "../insights/outline.ts";
import { colourLines } from "../model/syntax.ts";
import { CodeText } from "./CodeText.tsx";
import type { PeekLine } from "../insights/outline.ts";
import type { PeekTarget } from "../store/peek.ts";
import { openInEditor, readSourceLines } from "../tauri/commands.ts";

interface PeekProps {
  projectKey: string;
  target: PeekTarget;
  repoPath: string | null;
  onClose: () => void;
  onError: (message: string) => void;
}

type Loaded = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; lines: PeekLine[] };

/** The few source lines around the place where one thing uses another. */
export function Peek({ projectKey, target, repoPath, onClose, onError }: PeekProps) {
  const [loaded, setLoaded] = useState<Loaded>({ status: "loading" });
  const path = target.at?.path;
  const line = target.at?.line;

  useEffect(() => {
    if (path === undefined || line === undefined || repoPath === null) return;
    let stale = false;
    setLoaded({ status: "loading" });
    const range = peekRange(line);
    readSourceLines(projectKey, path, range.start, range.end).then((result) => {
      if (stale) return;
      if (result.ok) setLoaded({ status: "ready", lines: peekLines(result.value.startLine, result.value.lines, line) });
      else setLoaded({ status: "error", message: result.error });
    });
    return () => {
      stale = true;
    };
  }, [projectKey, path, line, repoPath]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      // Esc closes the peek before anything else hears it.
      event.stopPropagation();
      onClose();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [onClose]);

  const body = () => {
    if (target.at === undefined) return <p className="muted">The map does not say where this happens.</p>;
    if (repoPath === null) return <p className="muted">Set the repo folder in the Source tab to see the code.</p>;
    if (loaded.status === "loading") return <p className="muted">Loading…</p>;
    if (loaded.status === "error") return <p className="error-text" role="alert">{loaded.message}</p>;
    if (loaded.lines.length === 0) return <p className="muted">Line {target.at.line} is not in the file any more.</p>;
    const rows = colourLines(loaded.lines.map((row) => row.text), target.at.path);
    return (
      <pre className="source">
        {loaded.lines.map((row, index) => (
          <div key={row.number} className={row.call ? "source-line in-range" : "source-line"}>
            <span className="source-number">{row.number}</span>
            <CodeText tokens={rows[index]} />
          </div>
        ))}
      </pre>
    );
  };

  const openAt = async () => {
    if (target.at === undefined) return;
    const result = await openInEditor(projectKey, target.at.path, target.at.line);
    if (!result.ok) onError(result.error);
  };

  return (
    <section className="peek" aria-label={`Code of ${target.title}`}>
      <header className="panel-header">
        <div>
          <strong>{target.title}</strong>
          {target.at !== undefined && <span className="muted"> {target.at.path}:{target.at.line}</span>}
        </div>
        <span>
          {target.at !== undefined && repoPath !== null && <button type="button" className="link small" onClick={() => void openAt()}>Open in editor</button>}
          <button type="button" className="link" aria-label="Close peek" onClick={onClose}>✕</button>
        </span>
      </header>
      {body()}
    </section>
  );
}
