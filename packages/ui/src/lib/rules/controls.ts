import type { RuleTopic } from "./types.js";

/** What a control looks like from the inside: its own label and icon. */
export const controls: RuleTopic = {
	id: "controls",
	title: "Controls",
	summary:
		"A control or a pill holds its own label: nothing it says is cut, drawn over its border or broken inside a word.",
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
		{
			id: "mid-word-break",
			title: "A word or a number is never cut in two",
			check:
				"No plain word and no number is painted on two lines without a hyphen. An address, a token, a hash and a word past 24 letters may break.",
			why: '"Ativ / o" and "0,017 / 9" stop the eye on every row, and a number cut between its digits can be read as another number.',
			fix: "Use `overflow-wrap: break-word`, not `anywhere`: with `anywhere` the smallest width of the box is one letter, so a table or a grid takes the rest away. Then give the column room, shorten the label, or let the row stack.",
			strength: "heuristic",
			sources: [],
			severity: "error",
			checkable: "dom",
			detector: "mid-word-break",
		},
	],
};
