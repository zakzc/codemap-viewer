import { invoke } from "@tauri-apps/api/core";
import { loadCodemap, loadShard } from "../model/shards.ts";
import type { LoadedMap, Result } from "../model/types.ts";

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Calls a Tauri command and turns a rejection into a `Result`. */
async function call<T>(command: string, args?: Record<string, unknown>): Promise<Result<T>> {
  try {
    return { ok: true, value: await invoke<T>(command, args) };
  } catch (error) {
    return { ok: false, error: errorText(error) };
  }
}

/** Reads a file of the opened codemap folder. Rejects with the Rust error text. */
export function readCodemapFile(relativePath: string): Promise<string> {
  return invoke<string>("read_codemap_file", { relativePath });
}

/** Asks for a codemap `.json` file and loads it. `value` is null if the user cancelled. */
export async function openCodemapFile(): Promise<Result<LoadedMap | null>> {
  const picked = await call<string | null>("open_codemap_file");
  if (!picked.ok) return picked;
  if (picked.value === null) return { ok: true, value: null };
  return loadCodemap(readCodemapFile, picked.value);
}

/** Codemap files opened before that still exist, newest first. */
export function getRecentMaps(): Promise<Result<string[]>> {
  return call<string[]>("get_recent_maps");
}

/** Opens a map from the recent list again and loads it. */
export async function openRecentMap(path: string): Promise<Result<LoadedMap>> {
  const opened = await call<string>("open_recent_map", { path });
  if (!opened.ok) return opened;
  return loadCodemap(readCodemapFile, opened.value);
}

export async function clearRecentMaps(): Promise<Result<null>> {
  const result = await call<unknown>("clear_recent_maps");
  return result.ok ? { ok: true, value: null } : result;
}

export function loadMapShard(map: LoadedMap, shardId: string): Promise<Result<LoadedMap>> {
  return loadShard(map, shardId, readCodemapFile);
}

/** Repo folder saved on this machine for a project (`project.remote ?? project.name`). */
export function getRepoPath(projectKey: string): Promise<Result<string | null>> {
  return call<string | null>("get_repo_path", { projectKey });
}

/** Asks for the repo folder and saves it. `value` is null if the user cancelled. */
export function pickRepoPath(projectKey: string): Promise<Result<string | null>> {
  return call<string | null>("pick_repo_path", { projectKey });
}

export interface SourceSlice {
  startLine: number;
  lines: string[];
}

/** Key the repo path is saved under. */
export function projectKeyOf(map: LoadedMap): string {
  const project = map.manifest.project;
  return project?.remote ?? project?.name ?? "";
}

/** Lines of a file of the saved repo (with a little context). */
export function readSourceLines(projectKey: string, relativePath: string, start: number, end: number): Promise<Result<SourceSlice>> {
  return call<SourceSlice>("read_source_lines", { projectKey, relativePath, start, end });
}

/** Opens a file of the saved repo in the editor at `line`. */
export async function openInEditor(projectKey: string, relativePath: string, line: number): Promise<Result<null>> {
  const result = await call<unknown>("open_in_editor", { projectKey, relativePath, line });
  return result.ok ? { ok: true, value: null } : result;
}
