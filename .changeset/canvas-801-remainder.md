---
"@codeatlasdev/ui": minor
---

Canvas, the rest of #801. `@codeatlasdev/ui/canvas/board`: `Whiteboard` (sticky notes, rectangles, ellipses, text and a pen, keyboard access, colors, resize) on a Canvas2D layer (`ShapeLayer`, the `layered` prop of `Canvas`) that paints thousands of items on one `<canvas>` and makes only the selected or focused one a DOM node, with forced-colors support. `@codeatlasdev/ui/canvas/export`: `exportSVG`, `exportPNG`, `pageTheme`. `@codeatlasdev/ui/canvas/layout`: `dagreLayout`, `elkLayout` and `workerLayout`/`serveLayout` (dagre and elk as the app's optional peers, optionally in a Worker), plus `layeredLayout`, which now reorders columns to cross fewer edges (nested spans). `@codeatlasdev/ui/canvas/yjs`: `yCanvas` (property-level merge, undo of your own steps), `presence` and `RemoteCursors`. `FlowEditor`'s list uses a native `select` (the platform picker on a phone) and `./canvas/flow` is 2.9 kB smaller.
