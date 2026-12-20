---
"@codeatlasdev/ui": patch
---

`ScrollArea`, `PullToRefresh`, `Kanban` (peek), `LiquidGlass`, `ImageCrop`, `TrackPreview`, `AnnotationEditor` and `VideoPlayer` no longer write CSS properties with `style:` (#1930): runtime geometry is a private custom property (`--_sa-thumb-size`, `--_crop-left`, …) applied by the component's CSS, so an app rule on the part can override it. A transform that belongs to a gesture (the pull of `PullToRefresh`, the swipe of an immersive `VideoPlayer`) now exists only while the gesture runs (`data-pulled`, `data-dragging`). Rendering is unchanged.
