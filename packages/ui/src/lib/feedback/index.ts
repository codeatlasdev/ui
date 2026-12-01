// ─── @codeatlasdev/ui/feedback ────────────────────────────────────────────────
// Problem reports with a redacted screenshot, and help offered when a person is stuck: a subpath of its own.

export { default as AnnotationEditor } from "./AnnotationEditor.svelte";
export type { Point, Shape } from "./annotate.js";
export type {
	ConsoleLine,
	FeedbackCapture,
	FeedbackCaptureOptions,
	HtmlToImageLike,
	NetworkEntry,
} from "./capture.js";
export { createFeedbackCapture } from "./capture.js";
export type { FeedbackReport } from "./FeedbackPanel.svelte";
export { default as FeedbackPanel } from "./FeedbackPanel.svelte";
export { default as HelpOffer } from "./HelpOffer.svelte";
export { redactPii, redactUrl } from "./redact.js";
export type {
	StruggleDetector,
	StruggleGate,
	StruggleKind,
	StruggleOptions,
	StruggleSignal,
} from "./struggle.js";
export { createSessionGate, createStruggleDetector } from "./struggle.js";
