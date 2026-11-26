use std::collections::BTreeMap;
use std::fs;
use std::path::Path;

pub type RepoPaths = BTreeMap<String, String>;

/// Reads the saved map. A missing or corrupt file is treated as empty.
pub fn load(file: &Path) -> RepoPaths {
    fs::read_to_string(file)
        .ok()
        .and_then(|text| serde_json::from_str(&text).ok())
        .unwrap_or_default()
}

pub fn save(file: &Path, paths: &RepoPaths) -> Result<(), String> {
    if let Some(dir) = file.parent() {
        fs::create_dir_all(dir).map_err(|error| format!("Cannot create {}: {error}", dir.display()))?;
    }
    let text = serde_json::to_string_pretty(paths).map_err(|error| error.to_string())?;
    fs::write(file, text).map_err(|error| format!("Cannot write {}: {error}", file.display()))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_file(name: &str) -> std::path::PathBuf {
        let dir = std::env::temp_dir().join(format!("codemap-viewer-repo-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        dir.join("repo-paths.json")
    }

    #[test]
    fn round_trips() {
        let file = temp_file("roundtrip");
        let mut paths = RepoPaths::new();
        paths.insert("git@github.com:me/lettore.git".into(), "/Users/me/lettore".into());
        save(&file, &paths).unwrap();
        assert_eq!(load(&file), paths);
    }

    #[test]
    fn missing_or_corrupt_file_is_empty() {
        let file = temp_file("corrupt");
        assert!(load(&file).is_empty());
        save(&file, &RepoPaths::new()).unwrap();
        fs::write(&file, "{nope").unwrap();
        assert!(load(&file).is_empty());
    }
}
