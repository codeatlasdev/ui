// ─── @codeatlasdev/ui/room ────────────────────────────────────────────────────────────────────────
// Voice and video room primitives: no WebRTC, no dependency. Bring the tracks.

export { default as CallControls } from "./CallControls.svelte";
export { default as CallToggle } from "./CallToggle.svelte";
export type { Area, Fit, FitOptions, Spotlight, VisibleOptions } from "./layout.js";
export { bestFit, parseAspect, spotlightLayout, stableOrder, visibleCount } from "./layout.js";
export type { StageCapabilities } from "./media.js";
export { stageCapabilities, toggleFullscreen, togglePictureInPicture } from "./media.js";
export { default as StageGrid } from "./StageGrid.svelte";
export { default as StageTile } from "./StageTile.svelte";
