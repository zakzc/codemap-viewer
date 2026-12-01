use std::fs;
use std::path::{Path, PathBuf};

/// Codemap files opened before, newest first.
pub type Recent = Vec<String>;

pub const MAX_RECENT: usize = 10;

/// Reads the saved list. A missing or corrupt file is empty; entries that are not non-empty strings are dropped; at most `MAX_RECENT` are kept.
pub fn load(file: &Path) -> Recent {
    let value: Option<serde_json::Value> = fs::read_to_string(file).ok().and_then(|text| serde_json::from_str(&text).ok());
    let Some(serde_json::Value::Array(items)) = value else {
        return Recent::new();
    };
    items
        .into_iter()
        .filter_map(|item| match item {
            serde_json::Value::String(path) if !path.is_empty() => Some(path),
            _ => None,
        })
        .take(MAX_RECENT)
        .collect()
}

pub fn save(file: &Path, list: &Recent) -> Result<(), String> {
    if let Some(dir) = file.parent() {
        fs::create_dir_all(dir).map_err(|error| format!("Cannot create {}: {error}", dir.display()))?;
    }
    let text = serde_json::to_string_pretty(list).map_err(|error| error.to_string())?;
    fs::write(file, text).map_err(|error| format!("Cannot write {}: {error}", file.display()))
}

/// Puts `path` first, removing an earlier copy, and keeps at most `MAX_RECENT`.
pub fn push(list: &mut Recent, path: String) {
    list.retain(|item| item != &path);
    list.insert(0, path);
    list.truncate(MAX_RECENT);
}

/// The entries that are still files.
pub fn existing(list: &Recent) -> Recent {
    list.iter().filter(|path| Path::new(path).is_file()).cloned().collect()
}

/// The path as a `PathBuf`, only if it is in the saved list and still a file: the page must never choose the folder reads are confined to.
pub fn accept(list: &Recent, path: &str) -> Result<PathBuf, String> {
    if !list.iter().any(|item| item == path) {
        return Err("That file is not in the recent list".to_string());
    }
    let file = PathBuf::from(path);
    if !file.is_file() {
        return Err(format!("Not a file: {path}"));
    }
    Ok(file)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    fn temp_dir(name: &str) -> std::path::PathBuf {
        let dir = std::env::temp_dir().join(format!("codemap-viewer-recent-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn push_moves_to_front_dedupes_and_caps() {
        let mut list = Recent::new();
        for index in 0..12 {
            push(&mut list, format!("/maps/{index}.json"));
        }
        assert_eq!(list.len(), MAX_RECENT);
        assert_eq!(list[0], "/maps/11.json");
        push(&mut list, "/maps/5.json".into());
        assert_eq!(list[0], "/maps/5.json");
        assert_eq!(list.iter().filter(|path| path.as_str() == "/maps/5.json").count(), 1);
        assert_eq!(list.len(), MAX_RECENT);
    }

    #[test]
    fn round_trips() {
        let file = temp_dir("roundtrip").join("recent-maps.json");
        let list = vec!["/a/map.json".to_string(), "/b/map.json".to_string()];
        save(&file, &list).unwrap();
        assert_eq!(load(&file), list);
    }

    #[test]
    fn missing_or_corrupt_file_is_empty_and_bad_entries_are_ignored() {
        let file = temp_dir("corrupt").join("recent-maps.json");
        assert!(load(&file).is_empty());
        fs::write(&file, "{nope").unwrap();
        assert!(load(&file).is_empty());
        fs::write(&file, r#"["/a.json", 5, null, "", "/b.json"]"#).unwrap();
        assert_eq!(load(&file), vec!["/a.json".to_string(), "/b.json".to_string()]);
        let many: Vec<String> = (0..50).map(|index| format!("/m/{index}.json")).collect();
        fs::write(&file, serde_json::to_string(&many).unwrap()).unwrap();
        assert_eq!(load(&file).len(), MAX_RECENT);
    }

    #[test]
    fn only_existing_files_are_listed() {
        let dir = temp_dir("existing");
        let real = dir.join("map.json");
        fs::write(&real, "{}").unwrap();
        let real = real.to_string_lossy().into_owned();
        let gone = dir.join("gone.json").to_string_lossy().into_owned();
        let folder = dir.to_string_lossy().into_owned();
        let list = vec![gone, real.clone(), folder];
        assert_eq!(existing(&list), vec![real]);
    }

    #[test]
    fn a_path_not_in_the_list_is_refused() {
        let dir = temp_dir("refuse");
        let real = dir.join("map.json");
        fs::write(&real, "{}").unwrap();
        let real = real.to_string_lossy().into_owned();
        let list = vec![real.clone()];
        assert!(accept(&list, &real).is_ok());
        assert!(accept(&list, "/etc/passwd").is_err());
        assert!(accept(&Recent::new(), &real).is_err());
        let gone = dir.join("gone.json").to_string_lossy().into_owned();
        assert!(accept(&vec![gone.clone()], &gone).is_err());
    }
}
