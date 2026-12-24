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
				"No button, tab or button link has its label or icon past its border (an outside badge is fine).",
			why: "A label cut or drawn over the border reads as broken, and the clipped part is a word the person cannot read.",
			fix: "Size by content (`min-inline-size: max-content`), shorten the label or use a menu; no fixed grid of actions on a phone.",
			strength: "heuristic",
			sources: [],
			severity: "error",
			checkable: "dom",
			detector: "label-overflow",
		},
	],
};
