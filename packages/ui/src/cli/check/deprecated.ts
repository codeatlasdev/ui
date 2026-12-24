import type { Rule } from "../../lib/rules/types.ts";

/** `deprecated-component` (#2520). Not in the public registry: `./rules` has no bytes left, and only `check` reports it. */
export const DEPRECATED: Rule = {
	id: "deprecated-component",
	title: "No deprecated component",
	check: "A screen uses no component the library marks deprecated.",
	why: "It is removed in the next major and gets no new work.",
	fix: "Use the replacement the finding names.",
	strength: "heuristic",
	sources: [],
	severity: "warn",
	checkable: "static",
};
