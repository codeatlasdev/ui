import type { RuleTopic } from "./types.js";

export const imports: RuleTopic = {
	id: "imports",
	title: "Imports",
	summary: "What the app imports: entry points, their optional peers, the sheet a class needs.",
	rules: [
		{
			id: "internal-import",
			title: "The package is imported through its entry points",
			check:
				"No import reaches into the package's files (`dist/`, `src/`, a component path): only `@codeatlasdev/ui` and the entry points its `exports` lists.",
			why: "A deep path is not part of the public API: it moves or disappears in any release, and it can load a second copy of a component.",
			fix: 'Import the name from its entry point (`get_export` gives it), e.g. `import { Button } from "@codeatlasdev/ui"`.',
			strength: "heuristic",
			sources: [],
			severity: "error",
			checkable: "static",
		},
		{
			id: "optional-peer",
			title: "An entry point's optional peer is installed",
			check:
				"An app that imports `@codeatlasdev/ui/charts`, `/table`, `/code`, `/markdown` or `/testing` has the peer that entry imports (`echarts`, `@tanstack/svelte-table`, `shiki`, `axe-core`) installed, not only listed in `package.json`.",
			why: "The entry imports its peer on its own, and the package does not install it: without it the build fails on a missing export of a placeholder module, which does not name the package.",
			fix: "Install the peer the finding names (`bun add echarts`); when it is already listed, run the project's install (`bun install`).",
			strength: "heuristic",
			sources: [],
			severity: "error",
			checkable: "static",
		},
		{
			id: "sheet-import",
			title: "A class from an opt-in style sheet comes with its import",
			check:
				"An app using a class of a sheet `global.css` lacks (`.ca-clamp` of `styles/text.css`) imports that sheet.",
			why: "Without it the class matches no rule: nothing fails, and the loss shows only on screen.",
			fix: "Import the sheet the finding names once, next to `global.css`.",
			strength: "heuristic",
			sources: [],
			severity: "error",
			checkable: "static",
		},
	],
};
