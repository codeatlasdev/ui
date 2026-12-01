---
"@codeatlasdev/ui": minor
---

`codeatlas-ui audit <url> [routes...]` (#1582) renders each route in Chromium (Playwright, an optional peer) at 320 (reflow), 360, 390, 768 and 1280 px, in light and dark, scrolled to the end, runs the 31 detectors and prints the findings with their rule's Check, Why and Fix, `file:line` in a dev build and the top and end screenshots. Exit 0 clean, 2 findings, 1 a route did not render (an HTTP error, a crash, a timeout or a blank page is never critiqued). `--baseline <file>` marks the findings that are new, `--format text|json|sarif` (SARIF 2.1.0). The `ca-ui-mcp` tool `audit_screen` (#1583) runs the same engine and returns the findings in action language with the screenshot paths, capped, the rest in `report.json`.
