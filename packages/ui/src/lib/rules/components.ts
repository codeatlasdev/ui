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
				"No clickable element without a role, hand-made backdrop, tab list or segmented control, native `confirm()`, `alert()`, `prompt()` or bare `target=_blank` link.",
			why: "A copy lacks what the component does (focus, Escape, roles, touch size) and drifts from the theme.",
			fix: "`Button`, `Card`, `Dialog`, `Sheet`, `Drawer`, `Tabs`, `SegmentedControl`, `AlertDialog` or `ExternalLink`.",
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
				"Every `Dialog` has a title, icon-only controls a name, collections an empty state, and no `z-index` sits among `--ca-z-*`.",
			why: "Without them: an unnamed dialog or button, a blank list, or a layer over a modal.",
			fix: "`title` on `Dialog`, `aria-label` on icon buttons, an `EmptyState` for the collection, `--ca-z-*` for layers.",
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
				"No app template holds a native `<select>`, an `<input>` of type `time`, `date`, `datetime-local`, `month`, `week`, `number`, `range`, `checkbox`, `radio` or `color`, or an unstyled `<button>`.",
			why: "A native control ignores the theme, the focus ring and the sizes, and each platform draws its own.",
			fix: "`Select`, `Combobox`, `TimeField`, `DateField`, `MonthPicker`, `NumberField`, `SliderField`, `Checkbox`, `Switch`, `RadioGroup`, `ColorField`, `Button`, `IconButton`; your own tile is a classed `<button>`; excuse the rest with `ca-ui-workaround(#n)`.",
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
			fix: "Use its variables, data attributes (`list_parts`), `variant`, `size` or a `--ca-*` token; mark a missing hook `ca-ui-workaround(#n)`.",
			strength: "heuristic",
			sources: [],
			severity: "warn",
			checkable: "dom",
			detector: "part-override",
		},
	],
};
