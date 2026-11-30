---
"@codeatlasdev/ui": minor
---

Performance mode (#665): in `data-ca-perf="low"` only `opacity` and `transform` move (transitions and animations of color, background, shadow and size are instant, via `--ca-paint-fast` and `--ca-paint-scale`). With `performance: "auto"`, `perf.init()` also samples frame times after load and turns the mode `low` when the median is above 40 ms, never while the page is hidden, once per device (`perf.measured`, `localStorage` key `ca-perf-probe`). Forced `high` and `low` never probe.
