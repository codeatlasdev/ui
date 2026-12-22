import type { RuleTopic } from "./types.js";

/** The slips a person sees at once and no standard names: the detectors of `detectCraft`. */
export const craft: RuleTopic = {
	id: "craft",
	title: "Craft",
	summary:
		"The slips a person notices in the first second: a word cut in two, a crooked column, a gray screen.",
	rules: [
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
		{
			id: "ua-appearance",
			title: "No control wears the browser's own look",
			check:
				"No visible button or field has the browser's `outset` or `inset` border, and no button its gray fill.",
			why: "The gray 2px bevel is what a page looks like before anyone styled it: it reads as broken, and it changes with every browser and system.",
			fix: "Use `Button`, `IconButton`, `CopyButton` or a field of the kit. A control you draw yourself sets `border` and `background` (`0` and `none` count), next to its radius and padding.",
			strength: "heuristic",
			sources: [],
			severity: "error",
			checkable: "dom",
			detector: "ua-appearance",
		},
		{
			id: "see-through-bar",
			title: "What stays in place hides what scrolls under it",
			check:
				"A sticky or fixed box with text, over content that scrolls, has a fill of at least 90% or a blur behind it. A box with no fill at all is not judged.",
			why: "Text scrolling behind text is two texts on top of each other, and neither can be read.",
			fix: "Fill it with `var(--ca-surface-raised)` or `var(--ca-surface-overlay)`, or give it a blur role (`data-ca-blur`) under a style that blurs. The kit's own bars follow `data-style`: do not set a translucent background on them.",
			strength: "heuristic",
			sources: [],
			severity: "error",
			checkable: "dom",
			detector: "see-through-bar",
		},
		{
			id: "cell-offset",
			title: "Values start where their header starts",
			check: "No table column has all its values 5 to 28px to the right of the header.",
			why: "One crooked column makes the table look careless.",
			fix: "Open a record with `TableRow href` and `UserCell href` or an `<a>`, not a `Button` in the cell.",
			strength: "heuristic",
			sources: [],
			severity: "error",
			checkable: "dom",
			detector: "cell-offset",
		},
		{
			id: "zero-wall",
			title: "Nothing yet is said once",
			check: "Two or more numbers do not all read zero beside an empty chart.",
			why: "A wall of zeros fills the first screen a person sees after creating something, and looks like a failure.",
			fix: "Until the first event, show one `EmptyState` with the next step: in place of the numbers and the chart, or in the chart's `emptyState`.",
			strength: "heuristic",
			sources: [],
			severity: "warn",
			checkable: "dom",
			detector: "zero-wall",
		},
		{
			id: "colorless-screen",
			title: "A screen has more colour than its buttons",
			check:
				"From 900px up, an app screen has a picture, a chart, or a coloured icon or box that names something. Controls, navigation and statuses do not count.",
			why: "When only the button has a colour, every row and every screen look the same.",
			fix: "Give each kind a colour (`catTones`) with `IconTile` or `Badge`, a person a `UserCell`, a product an `Image`, the page its module's `icon` and `tone`.",
			strength: "heuristic",
			sources: [],
			severity: "warn",
			checkable: "dom",
			detector: "colorless-screen",
		},
	],
};
