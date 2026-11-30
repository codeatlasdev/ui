---
"@codeatlasdev/ui": major
---

`codeatlas-ui lint` adds two glass rules: `glass-border` (a glass edge drawn as a `border`, in a `class` or in CSS: draw it as an inset `box-shadow`) and `inline-backdrop` (a literal `backdrop-filter`: set `data-ca-blur`). A file in `allow` (`ui-guard.config.json`) may define the app's own glass: its glass findings print as `allowed:` and do not fail the run (#1227).

Migration: v5-lint-glass-rules
