import { LAYER_MOVED } from "../../primitives/layer-change.js";

/**
 * Puts the point a menu opens at in `<body>` (#2657): `position: fixed` inside a transformed pane counts from the pane,
 * and a pane that clips takes the menu with it. The menu itself is in the top layer.
 */
export function inBody(marker: HTMLElement): () => void {
	document.body.append(marker);
	return () => marker.remove();
}

/** Tells `onLayerChange` that the open menu went to another point (#2685). */
export const menuMoved = () => document.dispatchEvent(new Event(LAYER_MOVED));

/** Every role a menu item can have. */
export const MENU_ITEM_SELECTOR =
	'[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]';

/**
 * Items that belong to `menu` itself. A submenu's layer is declared inside its trigger item (so it
 * stays in the parent's tree), which means a plain `querySelectorAll` on the parent would also
 * return the submenu's items: keep only those whose closest menu is `menu`.
 */
export function ownItems(menu: HTMLElement | null | undefined): HTMLElement[] {
	if (!menu) return [];
	return Array.from(menu.querySelectorAll<HTMLElement>(MENU_ITEM_SELECTOR)).filter(
		(el) => el.closest('[role="menu"]') === menu
	);
}

/**
 * Keeps a press in the menu (#2682). The menu is a child of whatever holds its trigger, so its clicks and its Enter and
 * Space would press a clickable row around it too. A link's click goes on: a client-side router listens for it above.
 */
export function keepIn(e: MouseEvent | KeyboardEvent): void {
	const press =
		"key" in e ? e.key === "Enter" || e.key === " " : !(e.target as Element).closest("a[href]");
	if (press) e.stopPropagation();
}
