import type { RuleTopic } from "./types.js";

/** What a file gets wrong about the library's own names: components, props. Part of the `code` topic. */
export const api: RuleTopic["rules"] = [
	{
		id: "unknown-component",
		title: "Imports name only what the package exports",
		check: "Every name imported from an entry point of the package is exported by it.",
		why: "An invented name is `undefined` at run time or breaks the build.",
		fix: "Import the name the finding gives (`get_export` finds its entry point).",
		strength: "heuristic",
		sources: [],
		severity: "error",
		checkable: "static",
	},
	{
		id: "unknown-prop",
		title: "A component receives only props it declares",
		check:
			"Every attribute of a component is a prop or snippet of it, an attribute of its element, `data-*`, `aria-*` or `on<event>`.",
		why: "An unknown prop is ignored without an error.",
		fix: "Use the prop the finding names (`get_component` lists them).",
		strength: "heuristic",
		sources: [],
		severity: "error",
		checkable: "static",
	},
	{
		id: "missing-prop",
		title: "A component receives every prop it requires",
		check: "A tag passes each required prop and snippet.",
		why: "The part it fills is blank: a number with no name.",
		fix: "Pass the props the finding names.",
		strength: "heuristic",
		sources: [],
		severity: "error",
		checkable: "static",
	},
	{
		id: "menu-item-goto",
		title: "A component receives a link",
		check: "A menu item has an `href`, not `goto`.",
		why: "A `goto` is ignored by the browser without an error.",
		fix: "Use the prop the finding names (`get_component` lists them).",
		strength: "heuristic",
		sources: [],
		severity: "warn",
		checkable: "static",
	},
];
