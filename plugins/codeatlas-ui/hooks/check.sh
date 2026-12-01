#!/bin/sh
# Runs `codeatlas-ui check` for the plugin's hooks: the project's own install when the app depends on the package,
# else the package pinned to this plugin's version. The package is always named (-p): npx or bunx on the
# bin name alone would download a different package.
dir="${CLAUDE_PROJECT_DIR:-$PWD}"
bin="$dir/node_modules/.bin/codeatlas-ui"
if [ -x "$bin" ]; then
	exec "$bin" check --dir "$dir" "$@"
fi
exec npx -y -p @codeatlasdev/ui@4.6.0 codeatlas-ui check --dir "$dir" "$@"
