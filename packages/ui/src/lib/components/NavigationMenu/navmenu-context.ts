export interface Point {
	x: number;
	y: number;
}

/** Shared between a `NavigationMenu` and its items: which panel is open, whether it is pinned, and the hover timing. */
export interface NavMenuContext {
	/** Id of the open panel, or null. */
	readonly openId: string | null;
	/**
	 * The open panel was opened or confirmed by a click, a tap or a key: leaving does not close it,
	 * only a click on its button, a press outside, Escape or a link does (#1078). A hover-opened
	 * panel is provisional and closes when the pointer leaves.
	 */
	readonly pinned: boolean;
	/** Where a panel opened from the keyboard puts focus: its button (default) or its first link. */
	readonly focusOnOpen: "trigger" | "first";
	/** `pill`: the list is one rounded bar and every panel is centered under it. */
	readonly variant: "default" | "pill";
	/** `current`: a top-level item with an icon shows its text only while it is the current group. */
	readonly labels: "all" | "current";
	/** The element panels are placed against: the list in `pill`, null in `default` (each panel uses its own button). */
	readonly panelAnchor: HTMLElement | null;
	/** A panel opened while another was open: it takes the other's place without an entrance animation. */
	readonly switching: boolean;
	/** Opens `id` now (closing any other), pinned or provisional, or closes everything with null. */
	set(id: string | null, pin?: boolean): void;
	/**
	 * Pointer on an item's button: opens after the open delay, or at once when a panel is already
	 * open (a switch opens provisional). Ignored while the pointer travels the safe triangle toward
	 * the open panel, so a diagonal path never hands the gesture to a neighbour button. Returns
	 * false when it ignored the pointer, so the button asks again on the next move.
	 */
	enter(id: string, at?: Point): boolean;
	/** Pointer left an item's button or its panel: a provisional panel closes after the close delay. */
	leave(): void;
	/** Pointer entered the open panel: cancels a pending close. */
	keep(): void;
	/**
	 * The pointer left the button at `from` heading for `panel`: while it stays inside the triangle
	 * between `from` and the panel's two corners that face the button, no close is armed.
	 */
	aim(from: Point, panel: DOMRect): void;
}

export const NAVMENU_CONTEXT = Symbol("ca-navmenu");

/** Set by a `NavigationMenuItem` around its panel content: a link inside it is a panel link, not a top-level entry. */
export const NAVMENU_PANEL_CONTEXT = Symbol("ca-navmenu-panel");

/** `p` inside the triangle `a b c` (edges included). */
export function inSafeTriangle(p: Point, a: Point, b: Point, c: Point): boolean {
	const side = (u: Point, v: Point, w: Point) =>
		(u.x - w.x) * (v.y - w.y) - (v.x - w.x) * (u.y - w.y);
	const d1 = side(p, a, b);
	const d2 = side(p, b, c);
	const d3 = side(p, c, a);
	const neg = d1 < 0 || d2 < 0 || d3 < 0;
	const pos = d1 > 0 || d2 > 0 || d3 > 0;
	return !(neg && pos);
}
