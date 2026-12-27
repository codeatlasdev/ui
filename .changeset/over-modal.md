---
"@codeatlasdev/ui": patch
---

Development builds warn about a toast raised while a modal is open with no `Toaster` to show it, and `codeatlas-ui audit` reports a live region left under a dialog that opened before it (`painted-over`, #3078). A notice that was there first stays below, as it should. `Toaster` no longer throws in a DOM with no popover API when a dialog opens (#2952).
