---
"@codeatlasdev/ui": minor
---

`@codeatlasdev/ui/testing` closes the rest of #1828:
- `detect` and `detectPage` take a Playwright `Page` as it is, with no `as unknown as PageLike` cast: `evaluate` is typed to match its overloads.
- `collectFocusStops` (and the `focus-*` audit findings) stops at the page's own controls. The dev overlay `caThemePlugin` injects in `vite dev` (`ca-x-audit`, outside `<body>`) is no longer a Tab stop reported as "lands outside the viewport".
- `auditLayout` has two opt-in checks:
  - `outsideViewport` reports text or a control cut at the window's side with no way to scroll to it.
  - `crushedPanels` (`true` is 280px, or a number) reports a panel squeezed beside another.
