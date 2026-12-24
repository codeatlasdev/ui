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
				"No `overflow-y: hidden` or `clip` box hides text or a control, unless cropped on purpose (clamp, carousel, canvas, scripted scroll).",
			why: "No gesture scrolls a box that hides its overflow, though a script can, so a scripted check passes.",
			fix: "Let the box grow (`flex-shrink: 0`, `min-block-size: auto`) or scroll (`overflow-y: auto`); rounded corners take `overflow: clip`.",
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
				"With no modal open, nothing with `pointer-events: none` covers a fixed bar's text, and no text or controls in flow overlap.",
			why: "Covered text cannot be read, and hit tests miss it.",
			fix: "Move the bar out of the stacking context (`view-transition-name`, `transform`, `filter`, `contain: paint`) or lower the box; in flow, wrap text (`min-width: 0`).",
			strength: "heuristic",
			sources: [],
			severity: "error",
			checkable: "dom",
			detector: "painted-over",
		},
	],
};
