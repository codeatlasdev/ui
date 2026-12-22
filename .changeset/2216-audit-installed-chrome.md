---
"@codeatlasdev/ui": minor
---

`codeatlas-ui audit`, `codeatlas-ui compare` and the MCP `audit_screen` no longer need Playwright in the project (#2216). They use the project's Playwright when it is there, else the Chrome, Edge or Chromium installed on the machine; `--chrome <path>` or `CHROME_PATH` picks one, and `--cdp http://127.0.0.1:9222` attaches to a running browser and leaves its tabs alone (`chrome` and `cdp` in `audit_screen`). The findings are the same. Only `--login` still needs Playwright. No new dependency.
