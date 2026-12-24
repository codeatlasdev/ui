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
				"An app that imports `@codeatlasdev/ui/charts`, `/table`, `/code`, `/markdown` or `/testing` has the peer of that entry (`echarts`, `@tanstack/svelte-table`, `shiki`, `axe-core`) installed, not only listed in `package.json`.",
			why: "The package does not install the peer, and the build then fails on a placeholder module that does not name it.",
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
		{
			id: "global-stylesheet",
			title: "The global stylesheet is on the page",
			check: "`@codeatlasdev/ui/styles/global.css` is loaded.",
			why: "Without it no component has its style.",
			fix: 'Add `import "@codeatlasdev/ui/styles/global.css"` to `+layout.svelte` (SvelteKit), or to the Astro layout or page.',
			strength: "heuristic",
			sources: [],
			severity: "error",
			checkable: "dom",
		},
	],
};
