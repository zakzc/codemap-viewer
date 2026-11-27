#!/bin/sh
# Copies the built app to ~/Applications so it opens with a click (Spotlight, Launchpad, Dock).
set -eu
NAME="Codemap Viewer.app"
SRC="src-tauri/target/release/bundle/macos/$NAME"
DEST="$HOME/Applications"
[ -d "$SRC" ] || { echo "Build first: npm run tauri build -- --bundles app" >&2; exit 1; }
mkdir -p "$DEST"
rm -rf "$DEST/$NAME"
cp -R "$SRC" "$DEST/$NAME"
echo "Installed: $DEST/$NAME"
