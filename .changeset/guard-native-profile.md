---
"@codeatlasdev/ui": minor
---

`"profile": "native"` in `ui-guard.config.json` (or `--profile native` on `lint`, `check` and `doctor`) checks a desktop or embedded window (Tauri, Electron) as what it is (part of #1797). It turns off the rules that only hold in a phone browser: `literal-size` (raw px), `viewport-unit`, `vh-offset`, `screen-floor`, `clip-to-screen`, `fixed-bottom-offset`, `safe-area-top` and `safe-area-bottom`, plus the `viewport-fit` and `root-font-size` checks of `doctor`. Contrast, focus, literal colors, text and every other rule still run. The `off` line names the profile, and an unknown profile stops the run with the valid ones. The default stays `web`. The MCP `check_svelte` reads the profile from the same file.
