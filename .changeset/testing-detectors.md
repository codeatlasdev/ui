---
"@codeatlasdev/ui": minor
---

New subpath `@codeatlasdev/ui/testing/detectors`: eighteen UI detectors that run on any page, kit or not, in Chromium and WebKit. `detect(page | window, { only?, ...thresholds })` returns `Finding[]` (`{ detector, severity, message, rect?, selector? }`); `observeShifts` goes in `page.addInitScript` and measures layout shift in both engines (WebKit has no `layout-shift` entries). Detectors: `empty-band`, `gutter`, `sibling-overlap`, `raw-text`, `action-hierarchy`, `cls`, `focus-after-tap`, the measurable rules of the alive-UI list (`stretched-card`, `lonely-kpi`, `repeated-empty`, `label-measure`, `long-connector`, `row-alignment`, `proportional-digits`) and `truncated-with-room`, `edge-mismatch`, `tight-stack` and `status-as-action`. `DETECTORS` and `DEFAULTS` list the names and thresholds. Additive; `@codeatlasdev/ui/testing` is unchanged.
