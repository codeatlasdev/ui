---
"@codeatlasdev/ui": minor
---

`detectPage` can measure a scroll (#1849). The opt-in `scroll-jank` detector plays a fling (30 frames of decaying steps) and four PageDown jumps over the page and each scroll box much taller than its window, and warns when a frame takes longer than `jankFrameMs` (34), a long task runs (Chromium), or the content height moves more than `jankDriftPx` (50) while it scrolls; each box gets its position back. Timing depends on the machine, so it runs only when `only` names it (`detectPage(page, { only: ["scroll-jank"] })`) and `codeatlas-ui audit` runs it only with `--detectors scroll-jank`.
