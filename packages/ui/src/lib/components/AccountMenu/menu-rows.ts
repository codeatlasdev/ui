import { devWarn } from "../../utils/dev-warn.js";

/**
 * `children` written for the 5.2.0 menu (`DropdownMenuItem` and friends): their box becomes a `menu`, so the rows keep
 * their role, and each is a stop of the panel's keyboard order.
 */
export function menuRows(label: string) {
	return (node: HTMLElement) => {
		const rows = node.querySelectorAll<HTMLElement>('[role^="menuitem"]');
		if (!rows.length) return;
		node.setAttribute("role", "menu");
		node.setAttribute("aria-label", label);
		for (const row of rows) row.tabIndex = 0;
		devWarn(
			"account-menu-children",
			"<AccountMenu> children hold DropdownMenu rows. They still work; `items={[{ label, icon, href, onclick }]}` draws them as rows of the panel."
		);
	};
}
