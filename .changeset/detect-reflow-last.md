---
"@codeatlasdev/ui": patch
---

`detectPage` runs `reflow` last and waits for the page to settle after it puts the viewport back (#2190). The resize to 320 px remounts what depends on the width, and the detectors that ran after it measured a screen still loading its data: false `stretched-card` and contrast findings that moved between runs.
