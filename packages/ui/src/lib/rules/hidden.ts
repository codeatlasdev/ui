import type { RuleTopic } from "./types.js";

/** Content that is on the page but that nobody can scroll to or see. */
export const hidden: RuleTopic = {
	id: "hidden",
	title: "Hidden content",
	summary:
		"What a page renders can be reached and seen: no box cuts it off without a way to scroll, and nothing paints over a fixed bar.",
	rules: [
		{
			id: "unreachable-content",
			title: "Clipped content can be scrolled to",
			check:
				"No box with `overflow-y: hidden` or `clip` hides text or a control past its bottom, unless the crop is on purpose (a line clamp, a carousel, a canvas, a box the app scrolls itself).",
			why: "No gesture scrolls a box that hides its overflow, though a script can, so a scripted check passes.",
			fix: "Let the box grow (`flex-shrink: 0` or `min-block-size: auto` on a flex child of a scroll column) or let it scroll (`overflow-y: auto`). For rounded corners, `overflow: clip` on a box that does not shrink.",
			strength: "heuristic",
			sources: [],
			severity: "error",
			checkable: "dom",
			detector: "unreachable-content",
		},
		{
			id: "painted-over",
			title: "Nothing covers text",
			check:
				"No opaque box paints over the text of a fixed or sticky bar while letting pointer events through (`pointer-events: none`), and no text or controls in the flow overlap, with no modal open.",
			why: "Covered text cannot be read, and hit tests miss it.",
			fix: "Move the bar out of the ancestor making a stacking context (`view-transition-name`, `transform`, `filter`, `contain: paint`), or lower the decorative box. In the flow, let text wrap (`min-width: 0`).",
			strength: "heuristic",
			sources: [],
			severity: "error",
			checkable: "dom",
			detector: "painted-over",
		},
	],
};
