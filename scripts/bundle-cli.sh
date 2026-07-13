#!/usr/bin/env bash
# Bundle jexxx.us-cli into resources/jexxxus-cli for electron-builder extraResources.
set -euo pipefail

# Prefer a stable Node/npm (Electron packaging shells may have a broken npm shim).
if [[ -x /opt/homebrew/opt/node@22/bin/npm ]]; then
  export PATH="/opt/homebrew/opt/node@22/bin:$PATH"
elif [[ -n "${HOME:-}" && -x "$HOME/.nvm/versions/node/v22.19.0/bin/npm" ]]; then
  export PATH="$HOME/.nvm/versions/node/v22.19.0/bin:$PATH"
fi

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
CLI_SRC="${CLI_SRC:-$ROOT/../jexxx.us-cli}"
OUT="$ROOT/resources/jexxxus-cli"

if [[ ! -d "$CLI_SRC" ]]; then
  echo "error: jexxx.us-cli not found at $CLI_SRC" >&2
  echo "Set CLI_SRC to the CLI checkout path." >&2
  exit 1
fi

echo "→ Building JEXXXUS CLI from $CLI_SRC"
cd "$CLI_SRC"
npm ci
npm run build

echo "→ Staging bundled CLI to $OUT"
rm -rf "$OUT"
mkdir -p "$OUT"
cp package.json package-lock.json "$OUT/"
cp -R dist node_modules "$OUT/"
if [[ -d patches ]]; then
  cp -R patches "$OUT/"
fi

cp "$ROOT/scripts/bundled-cli.env" "$OUT/.env"
chmod 600 "$OUT/.env" 2>/dev/null || true

echo "✓ Bundled CLI ready ($(du -sh "$OUT" | cut -f1))"