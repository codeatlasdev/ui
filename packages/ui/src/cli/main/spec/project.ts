// What the commands that set up or inspect a project (../project.ts) take.
import { type CommandSpec, DIR, PROFILE } from "./types.ts";

const THEME = "file exporting theme (default src/lib/theme.ts)";

export const PROJECT_SPECS = {
	init: {
		about:
			"Wire @codeatlasdev/ui into a SvelteKit, Astro or Vite + Svelte project. Without --write it only reports.",
		options: {
			write: "create the missing files and apply the proposed changes",
			"with <list>":
				"also write lint, e2e and/or pwa (manifest, service worker, offline, robots, sitemap), comma separated",
			"agents [list]":
				"also the hooks, MCP server, skills and AGENTS.md block of these coding agents (claude, codex, omp, cursor, gemini, copilot, opencode; auto or no list: the ones found)",
			"dir <path>": DIR,
		},
	},
	template: {
		about:
			"List the whole screens of the library, or write one into a SvelteKit or Astro app. Without --write it only reports. Exit 1 on an unknown name, or when --write leaves a file of yours as it is.",
		args: "[name]",
		options: {
			write: "create the files",
			force: "with --write: also replace your files that differ",
			"dir <path>": DIR,
			json: "{ templates }, or { files, skipped, packages, next } with a name",
		},
	},
	doctor: {
		about:
			"Check peers, theme wiring, viewport meta, root font size and markers, with a one-line fix for each. Exit 1 on an error.",
		options: {
			fix: "apply the safe fixes (TODO(lib#n) to ca-ui-workaround(#n))",
			agents: "report which coding agents are set up, at which version, and what is stale",
			"profile <name>": PROFILE,
			"dir <path>": DIR,
			json: "{ findings }, or { agents } with --agents",
		},
	},
	theme: {
		about: "The build's contrast check on the theme. Exit 1 on a pair under WCAG AA.",
		args: "check",
		options: {
			"theme <file>": THEME,
			"tokens <json>": "check these runtime tokens instead",
			"dir <path>": DIR,
			json: "{ issues, missingAliases }",
		},
	},
	tokens: {
		about:
			"import: turn your design tokens into theme.ts, alpha flattened and every low-contrast pair listed. export: the theme and the brand as Dart for Flutter.",
		args: "import <css|json> | export",
		options: {
			"map <json>": "import: role -> token name (default: the shadcn names)",
			force: "import: overwrite --out",
			strict: "import: exit 1 on a low-contrast pair",
			"out <file>": "the file to write (export default: lib/ca_theme.dart)",
			"format <name>": "export: dart (the only one)",
			"theme <file>": `export: ${THEME}`,
			"brand <file>": "export: file exporting brand, a defineBrand input",
			check: "export: write nothing, exit 1 when --out is missing or out of date",
			"dir <path>": DIR,
		},
	},
	brand: {
		about:
			"Render the brand icons and src/generated/brand.ts without a Vite run (type-check jobs). Options as in caBrandPlugin.",
		options: {
			"theme <file>": THEME,
			"mark <svg>": "the mark to render",
			"out <dir>": "where the icons go",
			"base <url>": "their public path",
			"manifest <file>": "the module with the asset URLs",
			"name <text>": "the app's name",
			"short-name <text>": "the name under a home-screen icon",
			"dir <path>": DIR,
		},
	},
} satisfies Record<string, CommandSpec>;
