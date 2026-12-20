// ─── AppShell navigation types ────────────────────────────────────────────────

import type { Component, Snippet } from "svelte";
import type { IconComponent } from "../../types.js";
import { devWarn } from "../../utils/dev-warn.js";
import { clamp } from "../../utils/math.js";

export const PANEL_WIDTH = 200; // px, side panel (default)
export const PANEL_MIN_WIDTH = 160; // px, narrowest panel `panelWidth` or the resize handle can reach
export const PANEL_MAX_WIDTH = 480; // px, widest

/** `width` rounded to a whole pixel and held inside `[PANEL_MIN_WIDTH, PANEL_MAX_WIDTH]`; `PANEL_WIDTH` for a non-finite value. */
export function clampPanelWidth(width: number): number {
	if (!Number.isFinite(width)) return PANEL_WIDTH;
	return clamp(Math.round(width), PANEL_MIN_WIDTH, PANEL_MAX_WIDTH);
}

/**
 * Colour of a nav badge (`NavItem.badgeTone`, `NavModule.badgeTone`): `'brand'` (default) for
 * something new or pending, `'error'` for something overdue or failed, `'warning'` for something
 * that needs attention soon, `'neutral'` for a plain total. Each is a fill and label token pair.
 * A tone other than `'brand'` needs a `badgeLabel`: colour is not the only signal.
 */
export type NavBadgeTone = "brand" | "error" | "warning" | "neutral";

/**
 * Dev warning (once per `kind`) for a drawn badge whose tone would be its only signal: a
 * `badgeTone` other than `'brand'` and no `badgeLabel`. Called by `PanelNavItem` and `NavModuleBadge`.
 */
export function warnToneLabel(
	kind: "NavItem" | "NavModule" | "NavMoreRow" | "NavigationMenuItem" | "NavigationMenuLink",
	b: { label: string; badgeTone?: NavBadgeTone; badgeLabel?: string }
): void {
	if (b.badgeTone && b.badgeTone !== "brand" && !b.badgeLabel?.trim())
		devWarn(
			`${kind}-badge-label`,
			`${kind} "${b.label}": badgeTone="${b.badgeTone}" needs a badgeLabel (colour alone says nothing).`
		);
}

export interface NavItem {
	id: string;
	label: string;
	icon: IconComponent;
	path: string;
	/** Unread-style badge: announced as "N unread" and capped at 99+. For a plain total use `count`. */
	badge?: number;
	/**
	 * Replaces "N unread" in the link's name ("Returns 3 awaiting review"). Needed with a
	 * `badgeTone` other than `'brand'`. Translate it yourself: the shell cannot.
	 */
	badgeLabel?: string;
	/** Colour of `badge` (see `NavBadgeTone`). Default `'brand'`. */
	badgeTone?: NavBadgeTone;
	/**
	 * Neutral count shown after the label (records in a folder, items in a list). It is part of the
	 * link's name as a bare number, never "unread", and `0` renders. Large values abbreviate (`1.2k`).
	 */
	count?: number;
	/**
	 * A per-item marker: any CSS color (`#e11d48`, `var(--ca-success-main)`). Renders a decorative dot
	 * before the label, in place of the icon's position when `leading` is not set. The icon stays.
	 */
	color?: string;
	/** Replaces the icon (a color dot, an avatar, an emoji). Decorative: the label stays the name. */
	leading?: Snippet;
	/**
	 * Menu content for a "…" button at the end of the row, usually `DropdownMenuItem`s. The button is
	 * a sibling of the link (a link cannot contain a control), named "Actions for <label>", and
	 * appears on hover and focus.
	 */
	actions?: Snippet;
	isNew?: boolean;
	shortcut?: string;
	description?: string;
}

/** A drop in a reorderable list: `id` of the item that moved, from and to indexes inside `items`. */
export interface NavReorderEvent {
	id: string;
	from: number;
	to: number;
}

export interface NavSection {
	label?: string;
	collapsible?: boolean;
	/**
	 * Starts open (`true`) or closed (`false`) until the user toggles it. Unset follows
	 * `AppShellLayout`'s `sectionsDefaultOpen` (open by default). The section holding the current
	 * page always opens.
	 */
	defaultOpen?: boolean;
	items: NavItem[];
	/**
	 * Makes the items of this section reorderable: each row gets a grip (mouse, touch press-and-hold
	 * and keyboard through `useDnd`). Needs `reorder={NavReorder}` on `AppShellLayout` (opt-in, so the
	 * drag engine is only bundled by apps that reorder). The shell never reorders `items` itself;
	 * commit the move in your state, the new order flows back in. Not called when the drop lands where
	 * it started.
	 */
	onReorder?: (e: NavReorderEvent) => void;
}

export interface NavModule {
	id: string;
	label: string;
	/**
	 * Full name when the visible `label` is an abbreviation ("CRM" for "Customer relationships").
	 * It is the rail tooltip, the panel and mobile header title, and part of the accessible name.
	 * The accessible name stays the visible `label` (WCAG 2.5.3, label in name); the full label is the
	 * control's description (its `title`), read after the name. Defaults to `label`.
	 */
	fullLabel?: string;
	/**
	 * Caption of the module's tab in the `BottomNav` only ("Ajustes" for "Configurações"): a bar tab is
	 * a fifth of a phone, so a long label wraps and makes the bar taller. The rail, panel and "More" sheet keep `label`; the
	 * tab's accessible name is this caption and its description the full name. Defaults to `label`.
	 */
	shortLabel?: string;
	icon: IconComponent;
	basePath: string;
	/**
	 * Name of the group the module belongs to. Neighbouring modules with the same `group` stay
	 * together and a hairline separates one group from the next in the rail, the bottom navigation
	 * "More" list and the rail "More" menu. Set it on every module of the group; the order of
	 * `modules` is the order of the groups.
	 */
	group?: string;
	/**
	 * Keyboard shortcut shown beside the module in the rail "More" menu (`"G I"`). Display only: the
	 * shell registers no key.
	 */
	shortcut?: string;
	/**
	 * One line about the module, shown in its rail tooltip (`railTooltip`) next to the `shortcut`:
	 * what is behind the icon. Not part of the accessible name; keep it short (the tooltip is 192px wide).
	 */
	description?: string;
	/**
	 * Top navigation only (`AppShellLayout.topNav`): when the bar is too short for every module, items
	 * leave it from the end, the ones that are not `primary` first. The current module never leaves.
	 */
	primary?: boolean;
	/** Top navigation only: lives in the "More" menu, and on the bar only while it is the current module. */
	moreOnly?: boolean;
	/** Extra URL prefixes that also activate this module in the Rail */
	pathPrefixes?: string[];
	items: (NavItem | NavSection)[];
	/** Same as `NavSection.onReorder`, for the items that sit directly in `items` (outside any section). */
	onReorder?: (e: NavReorderEvent) => void;
	/**
	 * Marker on the module's rail icon and bottom-nav tab: a number (capped at 99+) or `'dot'`
	 * (something is going on, no count). `0` and `undefined` render nothing. The marker is part of
	 * the button's accessible name: "Inbox, 12 unread", or `badgeLabel` when set.
	 */
	badge?: number | "dot";
	/**
	 * Accessible text for `badge`, appended to the module label ("Map, Search running"). Needed for
	 * a `'dot'` that should say more than "New", and for a count that is not "unread" ("3 tasks
	 * pending"). Translate it yourself: the shell cannot.
	 */
	badgeLabel?: string;
	/**
	 * Colour of the `badge`: `'brand'` (default) for something pending, `'error'` for something
	 * overdue or failed, `'warning'` for something that needs attention soon, `'neutral'` for a plain
	 * total. Colour is not the only signal: say it in `badgeLabel` ("3 overdue").
	 */
	badgeTone?: NavBadgeTone;
}

/**
 * Panel content that replaces the module's header, list and footer (`AppShellLayout.panelOverride`):
 * an account panel, a profile, settings. It opens and closes without changing the route.
 */
export interface PanelOverride {
	id: string;
	icon?: IconComponent;
	/** Title of the panel header and name of its close button. */
	label: string;
	/** Body of the panel; `close` returns to the active module. */
	content: Snippet<[{ close: () => void }]>;
}

/** Props of the opt-in `RailMore` (see `AppShellLayout.railOverflow`). */
export interface RailMoreProps {
	/** `id` of the menu: the More button's `aria-controls` and `popovertarget`. */
	id: string;
	modules: NavModule[];
	/** The rail dock, measured to decide how many modules fit. */
	dock: HTMLElement | null;
	/** The More button, which the menu is laid out beside and gets focus back. */
	anchor: HTMLElement | null;
	/** How many modules fit (`Infinity` while measuring); written by the component. */
	fitting?: number;
	/** The menu is open; written by the component. */
	open?: boolean;
	activeIndex: number;
	labels: boolean;
	onSelect: (index: number) => void;
}

/** Props of the opt-in `RailTooltip` (see `AppShellLayout.railTooltip`). */
export interface RailTooltipProps {
	modules: NavModule[];
	/** The rail dock, which the tooltip listens on and anchors to the icon under the pointer or focus. */
	dock: HTMLElement | null;
	/** Hover delay in ms. Default 400; moving from one icon to the next opens at once. */
	delay?: number;
}

/** What `panelHeader` and `panelFooter` receive: the module the panel is showing. */
export interface PanelSlotContext {
	module: NavModule;
}

/** True when module `i` starts a new group: its `group` differs from the previous module's. */
export function startsGroup(modules: NavModule[], i: number): boolean {
	return i > 0 && modules[i].group !== modules[i - 1].group;
}

/** Props of the opt-in `NavReorder` list (see `NavExtras.reorder`). */
export interface NavReorderProps {
	items: NavItem[];
	onReorder: (e: NavReorderEvent) => void;
	label: string;
	isActive: (item: NavItem) => boolean;
}

/** A destination of the bottom bar that is a route: a real link, active by route prefix (`BottomNav.destinations`). */
export interface NavDestination {
	label: string;
	/** Where the tab goes. The tab is active on this path and on every path below it. */
	href: string;
	icon: IconComponent;
	/** Caption of the tab only, when `label` is too long for a fifth of a phone. */
	shortLabel?: string;
	/** Marker on the tab: a number (capped at 99+) or `'dot'`. */
	badge?: number | "dot";
	/** Accessible text for `badge`, in place of "N unread" or "New". */
	badgeLabel?: string;
	/** Colour of `badge`; a tone other than `'brand'` needs a `badgeLabel`. */
	badgeTone?: NavBadgeTone;
}

/** Tint of a `NavMoreRow` icon. */
export type NavMoreRowTone = "brand" | "success" | "warning" | "error" | "info";

/** One row of a `NavMoreGroup`: a link with an icon, a label, a badge at the end and a chevron. */
export interface NavMoreRow {
	label: string;
	href: string;
	icon?: IconComponent;
	/** Second line under the label (what the screen is for); the row's accessible description. */
	description?: string;
	/** Opens in a new tab (`target="_blank"`, `rel="noopener noreferrer"`) and says so in its name; the sheet never calls `onNavigate` for it. */
	external?: boolean;
	/** Tints the icon. Default: the text colour. */
	tone?: NavMoreRowTone;
	/** Text or count at the end of the row; a number is capped at 99+. */
	badge?: number | string;
	/** Accessible text for `badge`, in place of "N unread" (a number) or the text itself. Needed with a `badgeTone` other than `'brand'`. */
	badgeLabel?: string;
	/** Colour of `badge`. Default `'brand'`. */
	badgeTone?: NavBadgeTone;
}

/** A titled list of rows in the "More" sheet (`BottomNav.groups`). */
export interface NavMoreGroup {
	/** Heading of the group; the list is named by it. */
	title?: string;
	rows: NavMoreRow[];
	/** Titled sub-lists after `rows`, one heading level below the group (a group with sections and no rows of its own: `rows: []`). One level only. */
	sections?: { title: string; rows: NavMoreRow[] }[];
}

/** Props of the opt-in `NavMoreSheet` (see `AppShellLayout.moreSheet`). */
export interface NavMoreSheetProps {
	open: boolean;
	title: string;
	/** Every module (or destination) of the shell, in order, tabs included. */
	modules: NavModule[];
	/** Modules that did not fit on the bar. */
	rest: NavModule[];
	/** How many tabs the bar shows. */
	visibleCount: number;
	activeIndex: number;
	/** Closes the sheet. */
	close: () => void;
	/** Content under the list (account, sign out). */
	overflow?: Snippet;
	/** Grouped rows instead of the grid of `rest`: the sheet lists exactly these. */
	groups?: NavMoreGroup[];
	/** Route that is current, for the row (or destination) that gets `aria-current="page"`. */
	activeHref?: string;
	/** Called with a row's `href` (`"link"`) on a plain click; without it the link navigates natively. */
	onNavigate?: Navigate;
	/** `event` is set for a destination link: the shell lets a modified click open its tab. */
	onPick: (index: number, event?: MouseEvent) => void;
}

/**
 * Index of the `href` that is current for `pathname`: the longest one that equals it or sits above
 * it, on whole segments (`/propostas` is current on `/propostas/12`); `-1` when none is. `"/"` is
 * current on `"/"` only. Absolute URLs never match.
 */
export function findActiveHrefIndex(hrefs: readonly string[], pathname: string): number {
	let best = -1;
	let bestLength = -1;
	hrefs.forEach((href, index) => {
		if (!href.startsWith("/")) return;
		const length = trimmed(href).length;
		const hit = length === 0 ? trimmed(pathname) === "" : underPath(pathname, href);
		if (hit && length > bestLength) {
			best = index;
			bestLength = length;
		}
	});
	return best;
}

/** Opt-in nav features passed to `AppShellLayout` (`reorder`, `itemMenu`), shared through context. */
export interface NavExtras {
	reorder?: Component<NavReorderProps>;
	itemMenu?: Component<{ label: string; actions: Snippet }>;
}

/**
 * The app's router, as the shell calls it (`onNavigate`): `"tab"` for a switch of module or tab (rail, top bar,
 * bottom bar), `"link"` for a link inside one (panel or sidebar item, brand, a More row, a "+"). `createTabMemory`
 * restores a tab's last screen on a `"tab"` only; a link goes where it points (#1884).
 */
export type Navigate = (path: string, via: "tab" | "link") => void;

export interface SidebarState {
	panelOpen: boolean;
	pathname: string;
	setPanelOpen: (v: boolean) => void;
	togglePanel: () => void;
	navigate?: Navigate;
}

/** Type guard: true for a `NavSection` (a titled group of items), false for a plain `NavItem`. */
export function isNavSection(item: NavItem | NavSection): item is NavSection {
	return "items" in item && !("path" in item);
}

/** `path` without trailing slashes: `"/"` becomes `""`, so the root is the empty prefix. */
const trimmed = (path: string) => path.replace(/\/+$/, "");

/** True when `pathname` equals `prefix` or sits below it, on whole segments; trailing slashes are ignored. */
function underPath(pathname: string, prefix: string): boolean {
	const current = trimmed(pathname);
	const base = trimmed(prefix);
	return current === base || current.startsWith(`${base}/`);
}

/**
 * True when `pathname` is the item's path or sits below it; trailing slashes are ignored on both
 * sides. An item at `"/"` is active on `"/"` only, it does not claim every page.
 */
export function isItemActive(item: NavItem, pathname: string): boolean {
	// The root item is the page "/" itself; as a prefix it would cover the whole site.
	return trimmed(item.path) === "" ? trimmed(pathname) === "" : underPath(pathname, item.path);
}

/** Every navigable path of the given modules, in order, flattening sections. */
export function collectPaths(modules: NavModule[]): string[] {
	return modules.flatMap((mod) =>
		mod.items.flatMap((item) => (isNavSection(item) ? item.items.map((i) => i.path) : [item.path]))
	);
}

/**
 * Index of the module whose `basePath` or `pathPrefixes` match `pathname`; `-1` when none does.
 * Prefixes match whole path segments and the longest one wins, so a module at `basePath: "/"`
 * only gets the pages no other module claims, whatever the module order.
 */
export function matchModuleIndex(modules: NavModule[], pathname: string): number {
	let best = -1;
	let bestLength = -1;
	modules.forEach((mod, index) => {
		for (const prefix of [mod.basePath, ...(mod.pathPrefixes ?? [])]) {
			const length = trimmed(prefix).length;
			if (length > bestLength && underPath(pathname, prefix)) {
				best = index;
				bestLength = length;
			}
		}
	});
	return best;
}

/** Index of the module whose `basePath` or `pathPrefixes` match `pathname`; `0` when none does. */
export function findActiveModuleIndex(modules: NavModule[], pathname: string): number {
	return Math.max(0, matchModuleIndex(modules, pathname));
}

/**
 * The nav item that is active for `pathname` among one module's entries (sections flattened), or
 * `undefined` when none matches. Like modules, the most specific match wins whatever the order: with
 * items at `/a` and `/a/b`, `/a/b/1` is `/a/b` only and `/a/c` stays on `/a`. On a tie the first wins.
 */
export function findActiveItem(
	entries: ReadonlyArray<NavItem | NavSection>,
	pathname: string
): NavItem | undefined {
	let best: NavItem | undefined;
	let bestLength = -1;
	for (const entry of entries) {
		for (const item of isNavSection(entry) ? entry.items : [entry]) {
			const length = trimmed(item.path).length;
			if (length > bestLength && isItemActive(item, pathname)) {
				best = item;
				bestLength = length;
			}
		}
	}
	return best;
}

/** Path of the nav item that is active for `pathname` (see `findActiveItem`), or `null` when none matches. */
export function findActiveItemPath(modules: NavModule[], pathname: string): string | null {
	let best: NavItem | undefined;
	for (const mod of modules) {
		const hit = findActiveItem(mod.items, pathname);
		if (hit && (!best || trimmed(hit.path).length > trimmed(best.path).length)) best = hit;
	}
	return best?.path ?? null;
}

/** First navigable path inside a module (used by Rail/BottomNav on tap). */
export function firstModulePath(mod: NavModule): string {
	for (const entry of mod.items) {
		if (isNavSection(entry)) {
			if (entry.items.length > 0) return entry.items[0].path;
		} else {
			return entry.path;
		}
	}
	return mod.basePath;
}

/** Largest count a module badge shows; above it the badge reads `99+`. */
export const MODULE_BADGE_MAX = 99;

/** True when the module has a marker to draw: `'dot'`, or a count above zero. */
export function hasModuleBadge(mod: NavModule): boolean {
	return mod.badge === "dot" || (typeof mod.badge === "number" && mod.badge > 0);
}

/** Text drawn in a count badge (`'99+'` past the cap), empty for a dot or no badge. */
export function moduleBadgeText(mod: NavModule): string {
	if (typeof mod.badge !== "number" || mod.badge <= 0) return "";
	return mod.badge > MODULE_BADGE_MAX ? `${MODULE_BADGE_MAX}+` : String(mod.badge);
}

/**
 * Accessible name of a module button: the full label, plus the badge as text. `badgeLabel` wins;
 * without it a count reads "N unread" and a dot reads "New" (`unread` and `fresh` come from the
 * i18n group). The visible `label` is always part of the name (WCAG 2.5.3).
 */
export function moduleName(
	mod: NavModule,
	text: { unread: (count: number) => string; fresh: string }
): string {
	if (!hasModuleBadge(mod)) return mod.label;
	const extra =
		mod.badgeLabel ?? (mod.badge === "dot" ? text.fresh : text.unread(mod.badge as number));
	return `${mod.label}, ${extra}`;
}

/**
 * Props the shell passes to the component given as `AppShellLayout navigation` (`SidebarNav` from
 * `@codeatlasdev/ui/shell/sidebar`, or your own with the same contract).
 */
export interface SidebarNavProps {
	modules: NavModule[];
	activeIndex: number;
	pathname: string;
	/** Expanded (the list) or collapsed (the rail). */
	open: boolean;
	/** Animated extra width over the rail, in px: the list fades in as it grows. */
	extra: number;
	onToggle: () => void;
	onNavigate?: Navigate;
	brand?: Snippet;
	/** Under the brand: a search or ⌘K trigger (the shell's `railTop`). */
	top?: Snippet;
	/** Pinned at the end: account, notifications (the shell's `railBottom`). */
	bottom?: Snippet;
	persist: boolean;
	sectionsDefaultOpen?: boolean;
	tooltip?: Component<RailTooltipProps>;
	overflow?: Component<RailMoreProps>;
}
