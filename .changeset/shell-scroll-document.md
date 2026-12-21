---
"@codeatlasdev/ui": minor
---

`AppShellLayout scroll="document"` (#1818). For apps whose screens scroll the document: window scroll restoration and `scroll-padding-top` work as usual, the top bar or mobile header sticks to the top, and the shell sets `--ca-sticky-top` to its top inset, so sticky heads (yours, `EditableList scroll="page"`, grouped table rows, `MasterDetail layout="stack"`) rest under the bar. A `stage` stays behind the visible area and `LargeTitleHeader` follows the document's scroll. The default `scroll="shell"` is unchanged.

Fix: with `navigation="top"` below 900px, `--ca-shell-inset-top` was still the desktop bar's 52px instead of the mobile header's height (or 0 with `mobileHeader={false}`), so `PageShell`, `Screen` and `WorkspaceFrame` sized themselves against the wrong inset.
