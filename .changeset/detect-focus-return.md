---
"@codeatlasdev/ui": minor
---

`detectPage` checks where focus goes when Escape closes a popup (#1850). The `focus-return` detector opens each popup trigger of the page (a button with `aria-haspopup`, or `aria-expanded` and `aria-controls`; at most `focusReturnMax`, 8) with Enter, closes it with Escape and reports a trigger that does not get focus back, such as a history-backed sheet whose close resets focus to `<body>`. What Escape does not close (a disclosure) is closed again and skipped. A Playwright page presses the real keys; a `Window` clicks and sends a `keydown` of Escape. It runs in `codeatlas-ui audit` and reports under the new `focus-return` rule.
