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
			why: "A gesture never scrolls a box that hides its overflow, so what lies past its edge is out of reach; a script still scrolls it, so a programmatic check passes while a person cannot get there.",
			fix: "Let the box grow (`flex-shrink: 0` or `min-block-size: auto` on a flex child of a scroll column) or let it scroll (`overflow-y: auto`). Keep rounded corners with `overflow: clip` on a box that is not shrunk.",
			strength: "heuristic",
			sources: [],
			severity: "error",
			checkable: "dom",
			detector: "unreachable-content",
		},
		{
			id: "painted-over",
			title: "Nothing paints over a fixed bar",
			check:
				"No opaque box paints over the text of a fixed or sticky bar while letting pointer events through (`pointer-events: none`), with no modal open.",
			why: "The labels are gone for the eye while every hit test still finds the bar, so the bug passes the checks that look for covered controls.",
			fix: "Move the bar out of the ancestor that gives it a stacking context (`view-transition-name`, `transform`, `filter`, `contain: paint`), or put the decorative box under it (a lower `z-index`, or inside the bar).",
			strength: "heuristic",
			sources: [],
			severity: "error",
			checkable: "dom",
			detector: "painted-over",
		},
	],
};
