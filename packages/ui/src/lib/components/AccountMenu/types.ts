import type { Snippet } from "svelte";
import type { IconComponent } from "../../types.js";

/** An entry of the account menu (settings, notifications, help). */
export interface AccountMenuItem {
	label: string;
	icon?: IconComponent;
	/** Where the entry goes. Without `onclick`, a plain click calls `onNavigate(href)`, or the browser navigates when there is no `onNavigate`. */
	href?: string;
	/** Runs on pick, instead of navigating. */
	onclick?: () => void;
	/** One key that picks the entry while the panel is open, shown at the end of the row (hidden on touch). */
	shortcut?: string;
}

export type AccountPresence = "online" | "away" | "busy";

/** What the `context` slot gets: `done` swaps the slot for `message` with an Undo button. */
export interface AccountMenuContext {
	done: (message: string, undo: () => void) => void;
}

export interface AccountPanelProps {
	name: string;
	email?: string;
	/** A line under the name ("Admin"). */
	role?: string;
	/** Avatar image; the initials of `name` show without it. */
	src?: string;
	/** Shown on the trigger's name and, in the panel, picked by the person. Bindable. */
	presence?: AccountPresence;
	/** Makes the identity header a link to the profile. */
	headerHref?: string;
	items?: AccountMenuItem[];
	/** One slot under the header: a one tap action of the app's. */
	context?: Snippet<[AccountMenuContext]>;
	/** A Light / Dark / System picker bound to the theme store (`colorScheme`). Default true. */
	theme?: boolean;
	/** A Comfortable / Compact picker bound to `density`. */
	density?: boolean;
	/** Adds a "Sign out" entry that calls this. Without it there is none. */
	onSignOut?: () => void | Promise<void>;
	/** Asks before signing out: `true` in a dialog, `'inline'` in the row itself. Default false. */
	confirmSignOut?: boolean | "inline";
	/** Routes `href` entries; without it the browser navigates. */
	onNavigate?: (href: string) => void;
	/** Extra rows of the panel, above the theme picker. */
	children?: Snippet;
}
