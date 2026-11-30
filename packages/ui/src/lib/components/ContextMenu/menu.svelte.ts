import type { IconComponent } from "../../types.js";

/** One row of a data-driven menu. */
export interface MenuItemSpec {
	label: string;
	/** Leading icon (a `@lucide/svelte` component or any `IconComponent`). Not shown on a checkable row. */
	icon?: IconComponent;
	/** Shortcut hint at the row's end, platform-neutral: `Mod+K`, `Mod+Shift+P`, `Delete`. A hint only: the app binds the key. */
	shortcut?: string;
	variant?: "default" | "destructive";
	disabled?: boolean;
	/** A boolean makes the row checkable: `onselect` gets the new state and the menu stays open. */
	checked?: boolean;
	/** Rows of a submenu. The row then only opens it, so it has no `onselect`. */
	children?: MenuEntry[];
	/** Runs when the row is chosen (click, Enter, Space); the menu closes after, except on a checkable row. */
	onselect?: (checked?: boolean) => void;
}

/** A divider between groups of rows. */
export interface MenuSeparatorSpec {
	sep: true;
}

export type MenuEntry = MenuItemSpec | MenuSeparatorSpec;

/** Where a menu opens: from an event, anchored to an element, or at a viewport point (a long press `detail`). */
export type MenuTarget = MouseEvent | HTMLElement | { x: number; y: number };

export interface Menu {
	/** Whether the menu is showing. */
	readonly isOpen: boolean;
	/** The rows of the last `open`. Kept while the menu animates out. */
	readonly items: readonly MenuEntry[];
	/** Viewport point the menu is open at, or null when it is anchored to an element. */
	readonly point: { x: number; y: number } | null;
	/** The element the menu is anchored to, or null when it is open at a point. */
	readonly anchor: HTMLElement | null;
	/**
	 * Opens the menu with `items`; opening while open moves it and swaps the rows.
	 *
	 * - `contextmenu` event: opens at the pointer and cancels the browser's own menu.
	 * - any other event (a button `click`): anchored to `event.currentTarget`, so a keyboard click works too;
	 *   a second click on the same button closes the menu.
	 * - element: anchored to it, below its start edge.
	 * - `{ x, y }`: at that viewport point (the `longpress` action's `event.detail`).
	 */
	open(target: MenuTarget, items: readonly MenuEntry[]): void;
	close(): void;
}

/**
 * The state of one imperative context menu. Render it once with `<MenuHost {menu} />` and open it from any
 * number of targets with `menu.open(event, items)`.
 */
export function createMenu(): Menu {
	let isOpen = $state(false);
	let items = $state.raw<readonly MenuEntry[]>([]);
	let point = $state.raw<{ x: number; y: number } | null>(null);
	let anchor = $state.raw<HTMLElement | null>(null);

	return {
		get isOpen() {
			return isOpen;
		},
		get items() {
			return items;
		},
		get point() {
			return point;
		},
		get anchor() {
			return anchor;
		},
		open(target, next) {
			let el: HTMLElement | null = null;
			let at: { x: number; y: number } | null = null;
			if (target instanceof HTMLElement) el = target;
			else if (target instanceof Event) {
				if (target.type === "contextmenu") {
					target.preventDefault();
					at = { x: target.clientX, y: target.clientY };
				} else if (target.currentTarget instanceof HTMLElement) el = target.currentTarget;
				else at = { x: target.clientX, y: target.clientY };
			} else at = { x: target.x, y: target.y };
			if (isOpen && el && el === anchor && target instanceof Event) {
				isOpen = false;
				return;
			}
			items = next;
			point = at;
			anchor = el;
			isOpen = true;
		},
		close() {
			isOpen = false;
		},
	};
}
