---
"@codeatlasdev/ui": patch
---

The `--ca-edge-*` tokens re-resolve in every island (`data-preset`, `data-style`, `data-ca-tokens`, `data-theme-scope`): a field inside a `data-preset` island drew its edge with the root preset's `--ca-outline-control` instead of the island's `borderControl` (#1556).
