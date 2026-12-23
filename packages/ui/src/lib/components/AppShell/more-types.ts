import type { Snippet } from "svelte";
import type { IconComponent } from "../../types.js";
import type { NavModule } from "./types.js";
import type { Navigate } from "./types.js";
import type { NavBadgeTone } from "./types.js";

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
