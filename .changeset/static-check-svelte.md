---
"@codeatlasdev/ui": minor
---

Static check (#1583). `codeatlas-ui check [files...] [--changed] [--format text|json|agent] [--emit claude|codex|cursor|gemini|copilot|omp]` reads `.svelte` files without a browser and reports, with `file:line:column`, the rule id and a fix that names the real API: `unknown-component` and `unknown-prop` (with the nearest real name; a component that forwards its rest props accepts that element's attributes), `internal-import`, `part-override` (app CSS on a `.ca-*` class that is not a stable part) and every `codeatlas-ui lint` rule. Exit 0 clean, 2 findings, 1 could not check. `--emit <agent>` prints that agent's hook envelope (add `-stop` for the hook before it stops). `ca-ui-mcp` adds `check_svelte` (`source` or `path`) and `get_rules` (`id` or `query`). `components.json` gains `entryNames`, every name each entry point exports. The four new rules are in `@codeatlasdev/ui/rules`.
