export interface RecentLabel {
  name: string;
  /** The last two folders of the path, so equal file names can be told apart. */
  folder: string;
}

/** File name and a short folder for a recent-list entry; works for `/` and `\` paths. */
export function recentLabel(path: string): RecentLabel {
  const parts = path.split(/[\\/]/).filter((part) => part !== "");
  const name = parts[parts.length - 1] ?? "";
  const folder = parts.slice(-3, -1).join("/");
  return { name, folder };
}
