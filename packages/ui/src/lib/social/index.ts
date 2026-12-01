// ─── @codeatlasdev/ui/social ──────────────────────────────────────────────────
// Feed pieces that only a social product needs: a subpath of its own, so a page without them pays nothing.

export type { StoryAuthor } from "./StoryRail.svelte";
export { default as StoryRail } from "./StoryRail.svelte";
export type { StoryItem } from "./StoryViewer.svelte";
export { default as StoryViewer } from "./StoryViewer.svelte";
export type { Release, SegmentState, TapZone } from "./stories.js";
export { clampIndex, classifyRelease, segmentStates, tapZone } from "./stories.js";
