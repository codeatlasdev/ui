import type { RuleTopic } from "./types.js";

/** Read from the page's own events, not its layout (#1851). */
export const runtime: RuleTopic = {
	id: "runtime",
	title: "Runtime",
	summary: "The page runs without throwing and its own requests succeed.",
	rules: [
		{
			id: "runtime-error",
			title: "The page runs without errors",
			check: "Nothing throws uncaught or logs `console.error` or `console.warn` during the visit.",
			why: "What threw stops working: a chart stays a skeleton, a button does nothing.",
			fix: "Fix the error at the frame named; allow an expected message with `--runtime-allow`.",
			strength: "heuristic",
			sources: [],
			severity: "error",
			checkable: "dom",
			detector: "runtime-error",
		},
		{
			id: "failed-request",
			title: "The app's own requests succeed",
			check: "No request to the app's origin fails or answers 400 or more (5xx is an error).",
			why: "A failed request is missing data: a section stays empty and says nothing.",
			fix: "Fix the URL named; a request that may fail shows its error state (`Alert`).",
			strength: "heuristic",
			sources: [],
			severity: "error",
			checkable: "dom",
			detector: "failed-request",
		},
	],
};
