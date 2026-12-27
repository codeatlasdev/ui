import type { RuleTopic } from "./types.js";

/**
 * `@codeatlasdev/ui/rules/source`: the rules of what `codeatlas-ui check` reads in how a screen is written. An entry of
 * their own, so an app that explains findings of a page does not carry them; `check`, the MCP server, `rules.json` and
 * the generated docs read them with the rest (`all.ts`). Each is turned off in `ui-guard.config.json`
 * (`"rules": { "<id>": "off" }`).
 */
export const sourceRules: RuleTopic["rules"] = [
	{
		id: "unnamed-control",
		title: "A form control says what it is",
		check:
			"Every field, select, switch and checkbox of the library gets `label`, `aria-label`, `aria-labelledby` or an `id` a `Label` points at.",
		why: "A screen reader announces a control with no name as its type alone.",
		fix: "Pass `label` (with `hideLabel` when it must not show), or bind a `Label` to its `id`.",
		strength: "heuristic",
		sources: [],
		severity: "warn",
		checkable: "static",
	},
	{
		id: "icon-child",
		title: "A control takes its icon in a snippet, centred",
		check:
			"No icon among a control's children; beside one line of text an icon is centred within 0.5 px.",
		why: "A child icon sits on the baseline, off the text.",
		fix: "Use `{#snippet leading()}`, `trailing` or `icon` (`check --fix`).",
		strength: "heuristic",
		sources: [],
		severity: "error",
		checkable: "static",
	},
	{
		id: "unsafe-key",
		title: "A list is not keyed by a text that can repeat",
		check:
			"An `{#each}` key does not end in `label`, `name`, `title`, `text`, `description` or `date`, unless the list is written in the file.",
		why: "Svelte throws `each_key_duplicate` on a repeated key and the screen disappears.",
		fix: "Key by the id of the row, or by the index: `{#each rows as row, i (i)}`.",
		strength: "heuristic",
		sources: [],
		severity: "warn",
		checkable: "static",
		advisory: true,
	},
	{
		id: "hand-format",
		title: "Money, numbers and dates go through the library formatters",
		check:
			"No `toLocale*String`, `Intl.NumberFormat`, `Intl.DateTimeFormat`, or `toFixed` next to a currency sign.",
		why: "Hand formatting picks its own locale and precision, so two screens write one value two ways.",
		fix: "Use `formatCurrency`, `formatNumber`, `formatDate` or `formatDateInZone` from `@codeatlasdev/ui` (or `useFormat()`).",
		strength: "heuristic",
		sources: [],
		severity: "warn",
		checkable: "static",
		advisory: true,
	},
	{
		id: "fetch-in-effect",
		title: "Data is not loaded by hand in an effect",
		check: "No `$effect` fetches and writes state it reads itself, or a hand-kept loading flag.",
		why: "The effect runs again after its own writes, so a failure asks for ever, and the loading flag is left on.",
		fix: "Use `createResource` from `@codeatlasdev/ui/resource` and render it with `<Boundary resource={r}>`.",
		strength: "heuristic",
		sources: [],
		severity: "warn",
		checkable: "static",
	},
	{
		id: "mutate-in-effect",
		title: "A mutation is not started by an effect",
		check:
			"No tracked part of `$effect` calls `mutate` or `mutateAsync`, directly or through a function of the file.",
		why: "The mutation object is reactive: its own call changes what the effect reads, and it runs again without end.",
		fix: "Call it from the event that asks for it, or wrap the call in `untrack(() => ...)`.",
		strength: "heuristic",
		sources: [],
		severity: "error",
		checkable: "static",
	},
	{
		id: "type-error",
		title: "The checked files type-check",
		check:
			"The project's `svelte-check` reports no error in a checked file (`codeatlas-ui check --types`).",
		why: "The name check does not compile: a method or a value of the wrong type passes it and fails the build.",
		fix: "Change what the message names, then run `check --types` again.",
		strength: "heuristic",
		sources: [],
		severity: "error",
		checkable: "static",
	},
];
