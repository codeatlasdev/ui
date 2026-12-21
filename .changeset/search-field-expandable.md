---
"@codeatlasdev/ui": minor
---

`SearchField expandable` and `shortcut` (#1830). `expandable` shows a round search button until it is pressed, then the focused box; an empty box closes back to the button when it loses focus, or on a second Esc (the first clears the query). In a compact `PageShell` on a phone, the open box covers the header row. `shortcut="/"` (or `"mod+k"`) focuses the box, opening it if needed. It is registered as a hotkey: quiet while typing elsewhere or under a modal, listed in `ShortcutsDialog`, and exposed as `aria-keyshortcuts`.
