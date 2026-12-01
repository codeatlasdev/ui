---
"@codeatlasdev/ui": minor
---

AX: dev audit overlay (#1584). In `vite dev`, `caThemePlugin` (and the Astro integration `caUI`) injects an audit client: it runs the detectors in the page after load and after the DOM settles, exposes `window.__caAudit` (`run`, `findings`, `subscribe`, `copy`), shows a pill with the count and a panel with each finding (rule check, why, fix, `file:line`, the element outlined on hover or focus) and a "Copy for the agent" button, and POSTs the findings to `/__ca/audit`; `GET /__ca/audit` (all routes) or `?route=/x` gives an agent the latest findings without a browser. Nothing of it reaches a build. Turn it off with `caThemePlugin(theme, { audit: false })` or `caUI(theme, { audit: false })`.
