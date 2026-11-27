use std::path::Path;
use std::process::Command;

/// VS Code launchers to try, in order: the GUI app does not see the shell's PATH.
const VSCODE: [&str; 4] = [
    "code",
    "/opt/homebrew/bin/code",
    "/usr/local/bin/code",
    "/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code",
];

/// Opens `file` at `line` in VS Code (`code -g`), else Xcode (`xed -l`). Does not wait for the editor.
pub fn open_at(file: &Path, line: usize) -> Result<(), String> {
    let target = format!("{}:{}", file.display(), line.max(1));
    for launcher in VSCODE {
        if Command::new(launcher).args(["-g", &target]).spawn().is_ok() {
            return Ok(());
        }
    }
    let line_arg = line.max(1).to_string();
    if Command::new("xed").args(["-l", &line_arg]).arg(file).spawn().is_ok() {
        return Ok(());
    }
    Err("No editor found: install VS Code's `code` command or Xcode".to_string())
}
