// ─── @codeatlasdev/ui/media ───────────────────────────────────────────────────
// Video, screen capture and their helpers: a subpath of its own, so none of it reaches a page that does not use it.

export type {
	CaptureControllerLike,
	CaptureState,
	CaptureStats,
	FocusBehavior,
	ScreenCaptureOptions,
} from "./screen-capture.svelte.js";
export { createScreenCapture, ScreenCapture } from "./screen-capture.svelte.js";
export type { Region } from "./TrackPreview.svelte";
export { default as TrackPreview } from "./TrackPreview.svelte";
export { default as VideoCard } from "./VideoCard.svelte";
export type { VideoChapter, VideoTrack } from "./VideoPlayer.svelte";
export { default as VideoPlayer } from "./VideoPlayer.svelte";
export type { Chapter, Cue } from "./vtt.js";
export { chapterAt, cueAt, formatTime, parseVtt, sortChapters } from "./vtt.js";
