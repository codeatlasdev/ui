import type { RuleTopic } from "./types.js";

export const components: RuleTopic = {
	id: "components",
	title: "Using the components",
	summary:
		"Checks on the `ca-*` markup: hand-written copies of a component, a component used against its contract, and app CSS on a part outside the public API. Each finding says whether the app or the library is at fault.",
	rules: [
		{
			id: "reimplemented-component",
			title: "Markup that copies a component is replaced by the component",
			check:
				"No page holds a clickable element without a role, a hand-made backdrop, tab list or segmented control, a native `confirm()`, `alert()` or `prompt()`, or a `target=_blank` link but `ExternalLink`.",
			why: "A copy lacks what the component does (focus, Escape, roles, touch size) and drifts from the theme.",
			fix: "`Button` or `Card` for a clickable box, `Dialog`, `Sheet` or `Drawer` for a backdrop, `Tabs` or `SegmentedControl` for a tab list, `AlertDialog` for a native confirm, `ExternalLink` for a link out.",
			strength: "heuristic",
			sources: [],
			severity: "error",
			checkable: "dom",
			detector: "reimplemented-component",
		},
		{
			id: "contract",
			title: "A component is used within its contract",
			check:
				"Every `Dialog` has a title, every control with only an icon has an accessible name, every collection has an empty state, and no `z-index` of the app lies among the `--ca-z-*` layers.",
			why: "Leaving out the prop or token made for this gives a dialog a screen reader cannot name, a button no one can announce, a blank list, or a layer that covers a modal.",
			fix: "Pass `title` to `Dialog`, `aria-label` to an icon-only `Button` or `IconButton`, an `EmptyState` to the collection, and use `--ca-z-*` instead of a literal `z-index`.",
			strength: "heuristic",
			sources: [],
			severity: "error",
			checkable: "dom",
			detector: "contract",
		},
		{
			id: "native-control",
			title: "A form control is the kit's, not the browser's",
			check:
				"No `.svelte` template of an app holds a native `<select>` or an `<input>` of type `time`, `date`, `datetime-local`, `month`, `week`, `number`, `range`, `checkbox`, `radio` or `color`, nor an unstyled `<button>` (no class, no `button` rule in the file).",
			why: "A native control ignores the theme, the focus ring and the sizes, and each platform draws its own.",
			fix: "`Select` or `Combobox`, `TimeField`/`TimePicker`, `DateField`/`DatePicker`, `MonthPicker`, `NumberField`, `SliderField`, `Checkbox` or `Switch`, `RadioGroup`, `ColorField`, `Button`, `IconButton`; your own clickable tile is a classed `<button>`; excuse what the kit cannot replace with `ca-ui-workaround(#n)` after opening an issue.",
			strength: "heuristic",
			sources: [],
			severity: "error",
			checkable: "static",
			lint: "guard/native-control",
		},
		{
			id: "part-override",
			title: "App CSS restyles a part only through the public API",
			check:
				"No rule outside the library's layers selects a `ca-*` class that `dist/parts.json` does not list as a stable part.",
			why: "A part outside the list may be renamed or removed in any release, and the override then silently stops working.",
			fix: "Use the component's variables and data attributes (`get_component`, `list_parts`), a `variant` or `size` prop, or a `--ca-*` token; mark a missing hook with `ca-ui-workaround(#n)` after opening the issue.",
			strength: "heuristic",
			sources: [],
			severity: "warn",
			checkable: "dom",
			detector: "part-override",
		},
	],
};
