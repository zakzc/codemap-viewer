import { recentLabel } from "../model/recent.ts";
import { Menu } from "./LensMenus.tsx";

interface RecentProps {
  /** Paths of the maps opened before, newest first. */
  entries: readonly string[];
  onOpen: (path: string) => void;
  onClear: () => void;
}

/** Toolbar menu next to "Open codemap…": reopens a map without the file dialog. */
export function RecentMenu({ entries, onOpen, onClear }: RecentProps) {
  return (
    <Menu label="Recent" disabledHint={entries.length === 0 ? "No maps opened before" : null}>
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
    </Menu>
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
