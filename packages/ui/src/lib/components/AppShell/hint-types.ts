import type { NavItem, NavModule } from "./types.js";

/** Props of the opt-in `NavTooltip` (see `AppShellLayout.panelItemTooltip`): with an `item` it draws what that row shows. */
export interface NavTooltipProps {
	item?: NavItem;
	/** `id` of the item's description, which its link points at. */
	id?: string;
	/** Hover delay in ms. @default 400 */
	delay?: number;
}

/** Props of the opt-in `RailTooltip` (see `AppShellLayout.railTooltip`). */
export interface RailTooltipProps {
	modules: NavModule[];
	/** The rail dock, which the tooltip listens on and anchors to the icon under the pointer or focus. */
	dock: HTMLElement | null;
	/** Hover delay in ms. Default 400; moving from one icon to the next opens at once. */
	delay?: number;
}
