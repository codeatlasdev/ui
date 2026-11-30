---
"@codeatlasdev/ui": major
---

Contrast and comfort (#829). A sent `MessageBubble` is tonal by default: a brand tint with the primary text colour, readable on any brand at any length; `variant="solid"` keeps the brand fill for short messages. `codeatlas-ui theme check` runs the build's contrast check on the app's theme without a Vite run and exits 1 on a pair under WCAG AA.

Migration: v5-bubble-tonal
