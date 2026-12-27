// What the commands that read or rewrite the app's source (../code.ts) take.
import { type CommandSpec, DIR, PROFILE } from "./types.ts";

export const CODE_SPECS = {
	check: {
		about:
			'Static check of .svelte files against the library, no browser: unknown components and props (with the nearest real name), deep imports, parts that are not stable, plus the lint rules (turn one off with "rules": { "<id>": "off" } in ui-guard.config.json). Exit 0 clean, 2 findings, 1 could not check.',
		args: "[files...]",
		options: {
			changed: "the files changed against git HEAD plus the untracked ones",
			types:
				"also run the project's svelte-check and list its errors in the checked files (on in a -stop hook)",
			"format <name>": "text (default), json or agent",
			"emit <agent>":
				"print the hook envelope of an agent (claude, codex, cursor, gemini, copilot, omp; add -stop for its before-it-stops hook, -start for its session-start hook) and exit 0",
			baseline:
				"record the findings the project has now in .codeatlas/check-baseline.json; --emit then lists only new ones",
			fix: "write the fixes that are safe to make (an icon child moved to its snippet), then report what is left",
			strict: "exit 2 also for the rules new in 5.3, which only report until 6.0",
			"profile <name>": PROFILE,
			"dir <path>": DIR,
			json: "short for --format json",
		},
	},
	component: {
		about:
			"The API of a component or an export (import path, props, snippets, what it extends), from the installed package; the MCP get_component and get_export in a shell. After writing, run `codeatlas-ui check <file>`.",
		args: "[names...]",
		options: {
			list: "every component, or with words after it those that do that",
			json: "one JSON document",
			"dir <path>": DIR,
		},
	},
	lint: {
		cannotRun: 2,
		about:
			"UI guard for the app: written-out colors and px, inline styles, .ca-* overrides, literal text, hard navigation, layout and mobile rules (configured in ui-guard.config.json). Exit 0 clean, 1 findings, 2 could not run.",
		args: "[paths...]",
		options: {
			"rules [list]": "only these rules, comma separated; without a list, print their names",
			"profile <name>": PROFILE,
			json: "{ findings, allowed, off }",
		},
	},
	migrate: {
		about:
			"Rewrite code for renamed APIs and report what is left, per major (see MIGRATION.md). Without --write it only reports.",
		args: "[paths...]",
		options: {
			"from <version>": "required: what the code was written for (4, or 5.0.0)",
			"to <version>":
				"what to bring it to (default: the newest), with the behaviour changes on the way",
			write: "apply the rewrites",
			strict: "exit 1 when a usage not acknowledged was left for you to finish",
			"ack <ids>":
				"entries you reviewed (v5-segmented-sizing-auto,…), recorded in .codeatlas/migrations-ack.json and left out of later runs",
			"report <json|md>": "print the report in this format",
			json: "short for --report json",
		},
	},
	"migrate-react": {
		about:
			"List the shadcn/Radix/Base UI/MUI imports of a React app with their replacement, and the React props in ported .svelte files.",
		args: "[paths...]",
		options: {
			write: "fix the React props",
			json: "{ imports, changed, left }",
		},
	},
	workarounds: {
		about:
			"List the ca-ui-workaround(#n) markers, which release fixed each issue and what to use instead, and flag .ca-* selectors that target non-stable parts. Read-only.",
		args: "[paths...]",
		options: {
			strict: "exit 1 when a selector targets a non-stable part or a marker is pending",
			pending: "only the pending markers (file:line and reason), offline",
			"closed-in <version>": "only the markers whose fix is in that release or before",
			json: "{ installed, markers, malformed, selectors }",
		},
	},
} satisfies Record<string, CommandSpec>;
