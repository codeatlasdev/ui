---
"@codeatlasdev/ui": patch
---

One table of viewports: `VIEWPORTS`, `VIEWPORT_SETS`, `REFLOW_WIDTH` and `widthsOf` from `@codeatlasdev/ui/testing` are what `audit`, `compare`, the Playwright config of `init`, `REFERENCE_VIEWPORTS` and `AUDIT_MATRIX` read. `audit` now renders 360 px at 360×800 (was 360×844), the size the release audit uses, and the `init` config renders 768 px at 768×1024 (was 768×800), the size `audit` uses.
