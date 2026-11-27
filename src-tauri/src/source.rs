use serde::Serialize;
use std::fs;
use std::path::Path;

/// Files above this size are not previewed.
const MAX_FILE_BYTES: u64 = 2 * 1024 * 1024;
/// Lines of context shown around the asked range.
const CONTEXT_LINES: usize = 3;
/// Most lines returned in one slice.
const MAX_LINES: usize = 400;

#[derive(Serialize, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SourceSlice {
    /// 1-based number of the first returned line.
    pub start_line: usize,
    pub lines: Vec<String>,
}

/// Reads lines `start..=end` (1-based) of a text file plus a little context, clamped to the file.
pub fn read_slice(file: &Path, start: usize, end: usize) -> Result<SourceSlice, String> {
    let size = fs::metadata(file)
        .map_err(|error| format!("Cannot read {}: {error}", file.display()))?
        .len();
    if size > MAX_FILE_BYTES {
        return Err("File is too large to preview".to_string());
    }
    let text = fs::read_to_string(file).map_err(|_| "Not a UTF-8 text file".to_string())?;
    let all: Vec<&str> = text.lines().collect();
    if all.is_empty() {
        return Ok(SourceSlice { start_line: 1, lines: Vec::new() });
    }
    let end = end.max(start);
    let first = start.saturating_sub(CONTEXT_LINES).max(1).min(all.len());
    let last = (end + CONTEXT_LINES).min(all.len()).min(first + MAX_LINES - 1);
    let lines = all[first - 1..last].iter().map(|line| (*line).to_string()).collect();
    Ok(SourceSlice { start_line: first, lines })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_file(name: &str, content: &[u8]) -> std::path::PathBuf {
        let dir = std::env::temp_dir().join(format!("codemap-viewer-src-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        let file = dir.join("a.txt");
        fs::write(&file, content).unwrap();
        file
    }

    fn numbered(count: usize) -> Vec<u8> {
        (1..=count).map(|n| format!("line {n}\n")).collect::<String>().into_bytes()
    }

    #[test]
    fn returns_the_range_with_context() {
        let file = temp_file("range", &numbered(20));
        let slice = read_slice(&file, 8, 10).unwrap();
        assert_eq!(slice.start_line, 5);
        assert_eq!(slice.lines.first().unwrap(), "line 5");
        assert_eq!(slice.lines.last().unwrap(), "line 13");
    }

    #[test]
    fn clamps_to_the_file() {
        let file = temp_file("clamp", &numbered(5));
        let slice = read_slice(&file, 4, 99).unwrap();
        assert_eq!((slice.start_line, slice.lines.len()), (1, 5));
        let past = read_slice(&file, 50, 60).unwrap();
        assert_eq!(past.start_line, 5);
        assert_eq!(past.lines, vec!["line 5".to_string()]);
    }

    #[test]
    fn caps_the_number_of_lines() {
        let file = temp_file("cap", &numbered(1000));
        let slice = read_slice(&file, 1, 1000).unwrap();
        assert_eq!(slice.lines.len(), MAX_LINES);
    }

    #[test]
    fn refuses_binary_and_missing_files() {
        let binary = temp_file("binary", &[0xff, 0xfe, 0x00, 0x80]);
        assert!(read_slice(&binary, 1, 1).is_err());
        assert!(read_slice(&binary.with_file_name("nope.txt"), 1, 1).is_err());
    }

    #[test]
    fn an_empty_file_gives_no_lines() {
        let file = temp_file("empty", b"");
        assert_eq!(read_slice(&file, 1, 3).unwrap().lines.len(), 0);
    }
}
