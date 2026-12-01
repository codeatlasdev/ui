import type { RuleTopic } from "./types.js";

export const finish: RuleTopic = {
	id: "finish",
	title: "Finish",
	summary:
		"The details that make a screen look done with care: alignment, spacing, a number with its context. These are our own judgement, written down so a detector can hold them; none has a study behind it.",
	rules: [
		{
			id: "lonely-kpi",
			title: "A big number has its context",
			check:
				"A tile whose number is set at 20 px or more has a period, delta, target or trend beside it.",
			why: "A number alone says nothing: is 42 good, and compared to what?",
			fix: 'Pass `hint` and `trend` to `KpiCard` or `Stat` ("vs last week", +4%).',
			strength: "heuristic",
			sources: [],
			severity: "warn",
			checkable: "dom",
			detector: "lonely-kpi",
		},
		{
			id: "long-connector",
			title: "A connector does not outgrow what it connects",
			check:
				"A step or timeline connector is at most 4 times the average label and at most a quarter of its row.",
			why: "A long line becomes the dominant element in place of the steps it joins.",
			fix: "Cap it with `flex: 0 1 var(--ca-space-8)`.",
			strength: "heuristic",
			sources: [],
			severity: "error",
			checkable: "dom",
			detector: "long-connector",
		},
		{
			id: "row-alignment",
			title: "Rows of a list share one grammar",
			check:
				"In a list of three or more rows the description sits in the same place in every row: below the title in all or beside it in all, at the same left edge.",
			why: "Rows that lay out differently make the eye re-learn each one and the list look unfinished.",
			fix: "Render every row with one component or one row snippet (`AppList` rows share one layout) so the description sits in the same place in each.",
			strength: "heuristic",
			sources: [],
			severity: "error",
			checkable: "dom",
			detector: "row-alignment",
		},
		{
			id: "edge-mismatch",
			title: "Stacked fields share an edge",
			check: "Three or more stacked fields have the same left and right edges (within 2 px).",
			why: "Fields of different widths ragged on the right make a form look careless.",
			fix: 'Put them in `FormSection layout="stack"` and let each `Field` take the full column; do not give a field its own width.',
			strength: "heuristic",
			sources: [],
			severity: "error",
			checkable: "dom",
			detector: "edge-mismatch",
		},
		{
			id: "tight-stack",
			title: "Stacked fields are at least 8 px apart",
			check: "Two stacked fields (with their labels) are at least 8 px apart.",
			why: "A label that sits closer to the field above than to its own field is read as that field's.",
			fix: "Leave the spacing to `FormSection`, or give each pair 12 to 16 px (`--ca-space-3` to `--ca-space-4`).",
			strength: "heuristic",
			sources: [],
			severity: "error",
			checkable: "dom",
			detector: "tight-stack",
		},
	],
};
