---
"@codeatlasdev/ui": major
---

Screen composition (#1347). `auditLayout({ screen: "composed" | "collection" | "reading" | "sections" })` checks the declared screen type: a composed screen fits (neither the page nor a region in it scrolls, nothing crosses the fold), a collection keeps its frame and scrolls only inside, a long read cuts no figure at the first fold, every section fits one screen, and no figure is taller than the screen. `REFERENCE_VIEWPORTS` lists the seven sizes to check, short heights included. `PageShell fit` makes a page a composed screen (the body stretches to the visible height; taller content grows and scrolls), and `--ca-screen-h` inside a `PageShell` is the usable height of a screen. `codeatlas-ui lint` adds `clip-to-screen`: a screen-high box with `overflow: hidden`.

Migration: v5-lint-clip-to-screen
