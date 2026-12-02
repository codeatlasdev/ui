---
"@codeatlasdev/ui": major
---

Text of the display and input components is never cut by a larger text size or by the text spacing of WCAG 1.4.12 (#1619). `StatusChip`, `Chip`, the `Stat`/`KpiCard` label (title) and the `Select` and `Combobox` value no longer end with an ellipsis on one line: the text wraps and the box grows (`min-height`, no fixed `height`, no `white-space: nowrap`). At the default text size and a text that fits, nothing moves; a text that did not fit (a long label in a narrow cell) now shows in full on two lines instead of "…". The `text-zoom` and `text-spacing` detectors report no `owner: library` finding on a page of these components with long realistic content.

Migration: v5-text-wraps-not-clipped
