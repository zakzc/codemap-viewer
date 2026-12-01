import { recentLabel } from "../model/recent.ts";

interface RecentProps {
  /** Paths of the maps opened before, newest first. */
  entries: readonly string[];
  onOpen: (path: string) => void;
  onClear: () => void;
}

/** The recent maps as list items, then Clear recent: reopens a map without the file dialog. */
export function RecentItems({ entries, onOpen, onClear }: RecentProps) {
  return (
    <>
      {entries.map((path) => {
        const { name, folder } = recentLabel(path);
        return (
          <li key={path}>
            <button type="button" className="link" title={path} onClick={() => onOpen(path)}>
              {name} <span className="muted">{folder}</span>
            </button>
          </li>
        );
      })}
      <li role="separator" />
      <li>
        <button type="button" className="link" onClick={onClear}>Clear recent</button>
      </li>
    </>
  );
}

/** The start screen: the same entries as buttons. */
export function RecentList({ entries, onOpen }: Omit<RecentProps, "onClear">) {
  if (entries.length === 0) return null;
  return (
    <section className="recent-list" aria-label="Recent maps">
      <h2>Recent</h2>
      <ul>
        {entries.map((path) => {
          const { name, folder } = recentLabel(path);
          return (
            <li key={path}>
              <button type="button" className="link" title={path} onClick={() => onOpen(path)}>
                {name} <span className="muted">{folder}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
