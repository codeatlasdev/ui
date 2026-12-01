#!/bin/sh
# Runs `codeatlas-ui check` for the plugin's hooks: the project's own install when the app depends on a version
# that has `check` (5.0 and later), else the package pinned to this plugin's version. An older install would print
# its help, and on SessionStart that output goes into the agent's context (#1615). The package is always named
# (-p): npx or bunx on the bin name alone would download a different package.
dir="${CLAUDE_PROJECT_DIR:-$PWD}"
bin="$dir/node_modules/.bin/codeatlas-ui"
pkg="$dir/node_modules/@codeatlasdev/ui/package.json"
major=$(sed -n 's/^[[:space:]]*"version":[[:space:]]*"\([0-9][0-9]*\)\..*/\1/p' "$pkg" 2>/dev/null | head -n 1)
if [ -x "$bin" ] && [ "${major:-0}" -ge 5 ]; then
	exec "$bin" check --dir "$dir" "$@"
fi
exec npx -y -p @codeatlasdev/ui@4.6.0 codeatlas-ui check --dir "$dir" "$@"
