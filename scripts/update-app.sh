#!/bin/bash
# Builds Meze and installs it into /Applications, replacing the old version.
# Usage: pnpm update:app
set -euo pipefail
cd "$(dirname "$0")/.."

DATA_DIR="$HOME/Library/Application Support/Meze"

echo "▶ Building…"
pnpm build:app

APP_SRC="$(ls -d release/mac-*/Meze.app 2>/dev/null | head -1 || true)"
if [ -z "$APP_SRC" ]; then
  echo "✗ Build finished but no Meze.app was found under release/" >&2
  exit 1
fi

echo "▶ Closing Meze if it's running…"
osascript -e 'tell application "Meze" to quit' >/dev/null 2>&1 || true
sleep 1

# First install only: bring your existing ratings, notes and recipes along. Never overwrites.
if [ ! -f "$DATA_DIR/meze.db" ] && [ -f data/meze.db ]; then
  echo "▶ Copying your existing data into the app…"
  mkdir -p "$DATA_DIR"
  node scripts/export-db.mjs data/meze.db "$DATA_DIR/meze.db"
fi

echo "▶ Installing to /Applications…"
rm -rf /Applications/Meze.app
cp -R "$APP_SRC" /Applications/Meze.app

echo "▶ Opening Meze…"
open /Applications/Meze.app
echo "✓ Meze updated."
