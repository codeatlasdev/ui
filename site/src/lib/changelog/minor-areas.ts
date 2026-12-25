/** Where a change of a minor is met in an app, by the id of its entry in `packages/ui/migrations/<major>.json`. */
export const MINOR_AREAS: [label: string, id: RegExp][] = [
	[
		"Dates, numbers and forms",
		/^v\d+-(date|month|number|table-cell|counts|form|checkbox|choice|email)/,
	],
	[
		"App shell, lists and boards",
		/^v\d+-(kanban|table-sort|account|crash|more-sheet|section|no-borrowed|list-retry|chat|release|layout)/,
	],
	[
		"How things look",
		/^v\d+-(pane|paragraph|code-font|progress|calm|contrast|toast-look|press|phone|overlay|status|focus|named|sparkline)/,
	],
	["Errors, messages and docs", /^v\d+-(server|error|toaster|docs|chart)/],
	["Checks and command line", /^v\d+-(new-rules|check-|migrate|plugin)/],
];
