import type { RuleTopic } from "./types.js";

/** What a control looks like from the inside: its own label and icon. */
export const controls: RuleTopic = {
	id: "controls",
	title: "Controls",
	summary:
		"A button, tab or link-button holds its own label: nothing it says is cut or drawn over its border.",
	rules: [
		{
			id: "label-overflow",
			title: "A control's label fits inside it",
			check:
				"No button, tab or button-like link has its own label or icon running past its border (painted over the edge or clipped by it). A badge or ripple positioned outside the box on purpose is not the label, nor is visually hidden text.",
			why: "A label cut or drawn over the border reads as broken, and the clipped part is a word the person cannot read.",
			fix: "Let the control take its content's width (`min-inline-size: max-content`, not equal columns), shorten the label, or move the action into a menu. Never squeeze actions into a fixed grid on a phone.",
			strength: "heuristic",
			sources: [],
			severity: "error",
			checkable: "dom",
			detector: "label-overflow",
		},
	],
};
