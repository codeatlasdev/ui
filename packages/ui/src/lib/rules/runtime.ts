import type { RuleTopic } from "./types.js";

/** Read from the page's own events, not its layout (#1851). */
export const runtime: RuleTopic = {
	id: "runtime",
	title: "Runtime",
	summary:
		"The page runs without throwing, its own requests succeed and it scrolls without stutter.",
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
		{
			id: "scroll-jank",
			title: "A scroll does not stutter",
			check:
				"A fling and a few PageDown jumps over the page and each tall scroll box keep every frame under 34 ms, run no long task, and leave the content height where it was.",
			why: "A frame that takes two frames' time reads as a stutter under the finger, and content that grows while it scrolls makes the page jump.",
			fix: "Do no layout reads per row while scrolling (`getBoundingClientRect` in a scroll or resize handler), give a virtual list's rows an estimated height close to the real one, and move heavy work out of the scroll.",
			strength: "heuristic",
			sources: [],
			severity: "warn",
			checkable: "dom",
			detector: "scroll-jank",
		},
	],
};
