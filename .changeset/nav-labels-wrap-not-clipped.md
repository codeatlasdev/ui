---
"@codeatlasdev/ui": major
---

Navigation labels are never cut by a larger text size or by the text spacing of WCAG 1.4.12 (#1643). The `AppSettings` side list (a long label wraps and the item grows; the strip below 900px keeps one line and scrolls), the `AppShellLayout` panel rows and title, the bottom bar tab captions, the mobile header title, the compact `Stepper` label and the `SegmentedControl` segment (`min-height`, no fixed `height`) no longer end with an ellipsis on one line: the text wraps and the box grows. A label that fits looks the same. The rail captions stay one line (the rail is 52px wide) and the `SegmentedControl` `sizing: 'equal'` keeps its ellipsis; both carry the full text as `title`. The `text-zoom` and `text-spacing` detectors report no `owner: library` finding on a screen of the navigation components with long realistic labels at 360, 390 and 1280px.

Migration: v5-nav-labels-wrap-not-clipped
