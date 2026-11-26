use std::path::{Component, Path, PathBuf};

/// Joins `relative` to `root` and returns the canonical path, only if it stays inside `root`.
/// Rejects absolute paths, `..` and symlinks that lead outside.
pub fn resolve_inside(root: &Path, relative: &str) -> Result<PathBuf, String> {
    let relative_path = Path::new(relative);
    if relative.is_empty() || relative_path.is_absolute() {
        return Err(format!("Invalid path: {relative}"));
    }
    let only_normal = relative_path
        .components()
        .all(|part| matches!(part, Component::Normal(_) | Component::CurDir));
    if !only_normal {
        return Err(format!("Path escapes the folder: {relative}"));
    }

    let root = root
        .canonicalize()
        .map_err(|error| format!("Cannot open {}: {error}", root.display()))?;
    let full = root
        .join(relative_path)
        .canonicalize()
        .map_err(|error| format!("Cannot read {relative}: {error}"))?;
    if !full.starts_with(&root) {
        return Err(format!("Path escapes the folder: {relative}"));
    }
    Ok(full)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    fn temp_dir(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("codemap-viewer-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn resolves_files_inside_the_root() {
        let root = temp_dir("inside");
        fs::create_dir_all(root.join("shards")).unwrap();
        fs::write(root.join("shards/src.json"), "{}").unwrap();
        let path = resolve_inside(&root, "shards/src.json").unwrap();
        assert!(path.ends_with("shards/src.json"));
    }

    #[test]
    fn rejects_parent_absolute_and_empty_paths() {
        let root = temp_dir("reject");
        assert!(resolve_inside(&root, "../x.json").is_err());
        assert!(resolve_inside(&root, "shards/../../x.json").is_err());
        assert!(resolve_inside(&root, "/etc/passwd").is_err());
        assert!(resolve_inside(&root, "").is_err());
    }

    #[test]
    fn reports_missing_files() {
        let root = temp_dir("missing");
        assert!(resolve_inside(&root, "nope.json").is_err());
    }

    #[cfg(unix)]
    #[test]
    fn rejects_symlinks_leading_outside() {
        let root = temp_dir("symlink");
        let outside = temp_dir("symlink-outside");
        fs::write(outside.join("secret.json"), "{}").unwrap();
        std::os::unix::fs::symlink(outside.join("secret.json"), root.join("link.json")).unwrap();
        assert!(resolve_inside(&root, "link.json").is_err());
    }
}
