mod editor;
mod recent_maps;
mod repo_paths;
mod safe_path;
mod source;

use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use tauri::{AppHandle, Manager, State};
use tauri_plugin_dialog::DialogExt;

const REPO_PATHS_FILE: &str = "repo-paths.json";
const RECENT_MAPS_FILE: &str = "recent-maps.json";

/// The codemap folder the user opened. File reads are confined to it.
#[derive(Default)]
struct OpenedFolder(Mutex<Option<PathBuf>>);

fn pick_folder(app: &AppHandle) -> Result<Option<PathBuf>, String> {
    match app.dialog().file().blocking_pick_folder() {
        None => Ok(None),
        Some(path) => path
            .into_path()
            .map(Some)
            .map_err(|error| format!("Invalid folder: {error}")),
    }
}

fn repo_paths_file(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|error| format!("No app data folder: {error}"))?;
    Ok(dir.join(REPO_PATHS_FILE))
}

fn recent_maps_file(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|error| format!("No app data folder: {error}"))?;
    Ok(dir.join(RECENT_MAPS_FILE))
}

/// Remembers the file as the most recent one. A failure to write the list never fails the open.
fn remember(app: &AppHandle, file: &Path) {
    let Ok(list_file) = recent_maps_file(app) else {
        return;
    };
    let mut list = recent_maps::load(&list_file);
    recent_maps::push(&mut list, file.to_string_lossy().into_owned());
    let _ = recent_maps::save(&list_file, &list);
}

/// Makes `file` the opened map: reads are confined to its folder. Returns the file name.
fn set_opened(opened: &State<'_, OpenedFolder>, file: &Path) -> Result<String, String> {
    let (Some(folder), Some(name)) = (file.parent(), file.file_name()) else {
        return Err(format!("Invalid file: {}", file.display()));
    };
    if !file.is_file() {
        return Err(format!("Not a file: {}", file.display()));
    }
    *opened.0.lock().map_err(|_| "State is poisoned".to_string())? = Some(folder.to_path_buf());
    Ok(name.to_string_lossy().into_owned())
}

/// Async so it runs off the main thread: blocking dialogs deadlock there on macOS.
/// Asks for a codemap `.json` file and remembers its folder (shards are read from there).
/// Returns the file name, or `None` if cancelled.
#[tauri::command]
async fn open_codemap_file(app: AppHandle, opened: State<'_, OpenedFolder>) -> Result<Option<String>, String> {
    let Some(picked) = app.dialog().file().add_filter("Codemap", &["json"]).blocking_pick_file() else {
        return Ok(None);
    };
    let file = picked.into_path().map_err(|error| format!("Invalid file: {error}"))?;
    let name = set_opened(&opened, &file)?;
    remember(&app, &file);
    Ok(Some(name))
}

/// Codemap files opened before that still exist, newest first.
#[tauri::command]
fn get_recent_maps(app: AppHandle) -> Result<Vec<String>, String> {
    Ok(recent_maps::existing(&recent_maps::load(&recent_maps_file(&app)?)))
}

/// Opens a file from the recent list again (only paths the list holds are accepted). Returns the file name.
#[tauri::command]
fn open_recent_map(app: AppHandle, opened: State<'_, OpenedFolder>, path: String) -> Result<String, String> {
    let file = recent_maps::accept(&recent_maps::load(&recent_maps_file(&app)?), &path)?;
    let name = set_opened(&opened, &file)?;
    remember(&app, &file);
    Ok(name)
}

/// Empties the recent list.
#[tauri::command]
fn clear_recent_maps(app: AppHandle) -> Result<(), String> {
    recent_maps::save(&recent_maps_file(&app)?, &recent_maps::Recent::new())
}

/// Reads a file of the opened codemap folder (`codemap.json`, `shards/x.json`).
#[tauri::command]
fn read_codemap_file(opened: State<OpenedFolder>, relative_path: String) -> Result<String, String> {
    let root = opened
        .0
        .lock()
        .map_err(|_| "State is poisoned".to_string())?
        .clone()
        .ok_or("No codemap folder is open")?;
    let path = safe_path::resolve_inside(&root, &relative_path)?;
    fs::read_to_string(&path).map_err(|error| format!("Cannot read {relative_path}: {error}"))
}

/// The repo folder saved on this machine for a project key (`project.remote` or `project.name`).
#[tauri::command]
fn get_repo_path(app: AppHandle, project_key: String) -> Result<Option<String>, String> {
    let paths = repo_paths::load(&repo_paths_file(&app)?);
    Ok(paths.get(&project_key).filter(|path| PathBuf::from(path).is_dir()).cloned())
}

/// Asks for the repo folder of a project and saves it for this machine. `None` if cancelled.
#[tauri::command]
async fn pick_repo_path(app: AppHandle, project_key: String) -> Result<Option<String>, String> {
    let Some(folder) = pick_folder(&app)? else {
        return Ok(None);
    };
    let file = repo_paths_file(&app)?;
    let mut paths = repo_paths::load(&file);
    let path = folder.to_string_lossy().into_owned();
    paths.insert(project_key, path.clone());
    repo_paths::save(&file, &paths)?;
    Ok(Some(path))
}

/// The saved repo folder for a project, or an error the UI can show.
fn repo_root(app: &AppHandle, project_key: &str) -> Result<PathBuf, String> {
    repo_paths::load(&repo_paths_file(app)?)
        .get(project_key)
        .map(PathBuf::from)
        .filter(|path| path.is_dir())
        .ok_or_else(|| "No repo folder is set for this project".to_string())
}

/// Lines of a file of the project's repo, with context. `relative_path` comes from the codemap, so it is confined to the repo.
#[tauri::command]
fn read_source_lines(
    app: AppHandle,
    project_key: String,
    relative_path: String,
    start: usize,
    end: usize,
) -> Result<source::SourceSlice, String> {
    let file = safe_path::resolve_inside(&repo_root(&app, &project_key)?, &relative_path)?;
    source::read_slice(&file, start, end)
}

/// Opens a file of the project's repo in the editor at a line.
#[tauri::command]
fn open_in_editor(app: AppHandle, project_key: String, relative_path: String, line: usize) -> Result<(), String> {
    let file = safe_path::resolve_inside(&repo_root(&app, &project_key)?, &relative_path)?;
    editor::open_at(&file, line)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(OpenedFolder::default())
        .invoke_handler(tauri::generate_handler![
            open_codemap_file,
            get_recent_maps,
            open_recent_map,
            clear_recent_maps,
            read_codemap_file,
            get_repo_path,
            pick_repo_path,
            read_source_lines,
            open_in_editor
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
