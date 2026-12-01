import type { BoundaryShape } from "../Boundary/Boundary.svelte";

/** The panes a screen can lay out. `master` and `detail` are the two columns of a `master-detail` screen. */
export type ScreenPane = "main" | "aside" | "feed" | "steps" | "master" | "detail";

/** What fills the screen under the header: a column of panes, a list and its detail, a board, or the two sides of an auth page. */
export type ScreenBody = "page" | "master-detail" | "board" | "auth";

/**
 * What a kind of screen decides, from the width it is given and never from the device. One entry per kind: a
 * recipe is a row of this table, and the docs, the dev attributes and the tests read the same row.
 */
export interface ScreenRecipe {
	/** The page width, as `PageShell`'s `layout`. `undefined`: its default. */
	layout: "record" | "dashboard" | "settings" | "form" | "table" | "fluid" | undefined;
	body: ScreenBody;
	/** The most panes side by side. Width decides how many: 1 under 840 px, 2 from 840, 3 from 1600 (Material 3 compact/medium, expanded, extra-large). */
	panes: 1 | 2 | 3;
	/** Who scrolls: `page` (the page itself, one scroller) or `panes` (the screen fits the window and each pane scrolls inside it). */
	scroll: "page" | "panes";
	/** Where navigation lives: `shell` (the app's rail or bottom bar), `steps` (the screen's own `Stepper`), `back` (a back link and no shell navigation), `none` (a screen before sign-in). */
	nav: "shell" | "steps" | "back" | "none";
	/** The shape of the skeleton while the first load runs (`Boundary shape`); the `shape` prop replaces it. */
	shape: BoundaryShape;
	/** The panes under 840 px, top to bottom. */
	mobile: readonly ScreenPane[];
	/** Caps the whole column and centres it (any CSS length). */
	maxWidth?: string;
}

/**
 * The recipes of every kind of screen. `custom` is the audited way out: the default width, one pane, and a `reason`.
 */
export const screenRecipes = {
	record: {
		layout: "record",
		body: "page",
		panes: 3,
		scroll: "page",
		nav: "shell",
		shape: "record:6",
		mobile: ["main", "aside", "feed"],
	},
	list: {
		layout: "table",
		body: "page",
		panes: 2,
		scroll: "page",
		nav: "shell",
		shape: "list:8",
		mobile: ["main", "aside"],
	},
	board: {
		layout: "fluid",
		body: "board",
		panes: 1,
		scroll: "panes",
		nav: "shell",
		shape: "cards:3",
		mobile: ["main"],
	},
	dashboard: {
		layout: "dashboard",
		body: "page",
		panes: 3,
		scroll: "page",
		nav: "shell",
		shape: "cards:4",
		mobile: ["main", "aside", "feed"],
	},
	settings: {
		layout: "settings",
		body: "page",
		panes: 2,
		scroll: "page",
		nav: "shell",
		shape: "record:6",
		mobile: ["main", "aside"],
	},
	form: {
		layout: "form",
		body: "page",
		panes: 2,
		scroll: "page",
		nav: "shell",
		shape: "record:5",
		mobile: ["main", "aside"],
	},
	wizard: {
		layout: "form",
		body: "page",
		panes: 2,
		scroll: "page",
		nav: "steps",
		shape: "record:4",
		mobile: ["steps", "main"],
	},
	"master-detail": {
		layout: "fluid",
		body: "master-detail",
		panes: 3,
		scroll: "panes",
		nav: "shell",
		shape: "list:8",
		mobile: ["master"],
	},
	focus: {
		layout: undefined,
		body: "page",
		panes: 1,
		scroll: "page",
		nav: "back",
		shape: "record:4",
		mobile: ["main"],
		maxWidth: "44rem",
	},
	auth: {
		layout: undefined,
		body: "auth",
		panes: 2,
		scroll: "page",
		nav: "none",
		shape: "list:3",
		mobile: ["main"],
	},
	custom: {
		layout: undefined,
		body: "page",
		panes: 1,
		scroll: "page",
		nav: "shell",
		shape: "list:3",
		mobile: ["main"],
	},
} as const satisfies Record<string, ScreenRecipe>;

/** The kind of screen: a key of {@link screenRecipes}. `custom` is the audited way out (then `reason` says why no other fits). */
export type ScreenKind = keyof typeof screenRecipes;

/** The width from which a screen lays out two panes (Material 3 expanded). The CSS of `Screen.svelte` repeats it. */
export const TWO_PANES_FROM = 840;
/** The width from which a screen lays out three panes (Material 3 extra-large). The CSS of `Screen.svelte` repeats it. */
export const THREE_PANES_FROM = 1600;

/** How many panes a screen shows in `width` px of room, at most `most`. */
export function paneCount(width: number, most: 1 | 2 | 3 = 3): 1 | 2 | 3 {
	const fits = width >= THREE_PANES_FROM ? 3 : width >= TWO_PANES_FROM ? 2 : 1;
	return Math.min(fits, most) as 1 | 2 | 3;
}
