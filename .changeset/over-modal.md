---
"@codeatlasdev/ui": minor
---

`overModal` is public (`@codeatlasdev/ui/actions`): an app that draws `toast.items` itself attaches it to its host, which then stays above open dialogs (#3078). Development builds warn when a toast waits under a modal with no host above it, and `codeatlas-ui audit` reports a live region left under a dialog (`painted-over`). `Toaster` no longer throws in a DOM with no popover API when a dialog opens (#2952).
