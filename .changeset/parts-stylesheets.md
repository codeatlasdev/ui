---
"@codeatlasdev/ui": patch
---

`parts.json` lists the classes of the shipped style sheets (#1800, #1808). `codeatlas-ui workarounds` flagged `.ca-prose`, `.ca-code`, `.ca-table-wrap`, `.ca-selectable`, `.ca-truncate`, `.ca-sr-only` and the other utilities as "not a stable part", though the docs tell apps to use them. Classes are counted as a component's part only when its own `<style>` defines them. A new `stylesheets` section names each sheet, how to import it and its classes, and `workarounds --strict`, `check`, the audit's `part-override` and MCP `list_parts` (`list_parts prose`) accept them. `ca-x-*` classes are still internal.

Parts are also credited to the right owner. A comma inside `:where(…)` or `:is(…)` split the selector list, so a component that styled another sheet's class there listed it as its own: `Markdown` listed `.ca-table-wrap` (now under `styles/prose.css`), and `Screen` listed `.ca-md__master` and `.ca-page-shell__filters` (they stay under `MasterDetail` and `PageShell`). Every one of these classes stays stable.
