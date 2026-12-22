/**
 * `accessible-name` (#2416): a button, a link, a field or an image a screen reader can only announce by its kind.
 * The name is `aria-labelledby`, `aria-label`, the native `<label>`, `alt`, the value of an input button, the visible
 * text of what is inside (buttons and links only, not `aria-hidden`), or `title`. A placeholder is not a label.
 *
 * It runs in the page (`page.evaluate` sends only this function's source), so it uses nothing from outside.
 */
import type { Finding } from "../detectors.js";

export function craftInPage(): Finding[] {
	const w = window as unknown as { __caSel: (e: Element) => string };
	const ROLES = ["button", "link", "checkbox", "switch", "combobox", "textbox", "tab", "menuitem"];
	const WHAT = `button,a[href],input:not([type="hidden"]),select,textarea,img:not([alt]),svg[role="img"],${ROLES.map((r) => `[role="${r}"]`)}`;
	const hidden = (el: Element) => {
		const s = getComputedStyle(el);
		return s.display === "none" || el.matches('[hidden],[aria-hidden="true"],[inert]');
	};
	const attr = (el: Element, name: string) => el.getAttribute(name)?.trim() ?? "";
	const inside = (node: Node, skip?: Element): string => {
		if (node.nodeType === 3) return node.nodeValue?.trim() ?? "";
		if (!(node instanceof Element) || node === skip || hidden(node)) return "";
		if (getComputedStyle(node).visibility === "hidden") return "";
		const named = attr(node, "aria-label") || attr(node, "alt");
		if (named) return named;
		if (node.tagName.toLowerCase() === "svg")
			return node.querySelector(":scope > title")?.textContent?.trim() ?? "";
		const kids = node.shadowRoot ?? node;
		const slot = node instanceof HTMLSlotElement ? node.assignedNodes() : [];
		return (
			[...(slot.length ? slot : kids.childNodes)]
				.map((n) => inside(n, skip))
				.join(" ")
				.trim() || attr(node, "title")
		);
	};
	const name = (el: Element, role: string): boolean => {
		const ids = attr(el, "aria-labelledby").split(/\s+/).filter(Boolean);
		const by = ids.some((id) => {
			const l = document.getElementById(id);
			return !!l && !!(attr(l, "aria-label") || l.textContent?.trim());
		});
		if (by || attr(el, "aria-label") || attr(el, "title")) return true;
		const labels = (el as HTMLInputElement).labels;
		if (labels && [...labels].some((l) => attr(l, "aria-label") || inside(l, el))) return true;
		if (el instanceof HTMLInputElement) {
			if (el.type === "submit" || el.type === "reset") return true; // the browser names them
			if (el.type === "button") return !!el.value.trim();
			if (el.type === "image") return !!attr(el, "alt");
		}
		if (el.tagName.toLowerCase() === "svg")
			return !!el.querySelector(":scope > title")?.textContent?.trim();
		if (/^(img|input|select|textarea)$/i.test(el.tagName)) return false;
		return !/^(combobox|textbox)$/.test(role) && !!inside(el);
	};
	const out: Finding[] = [];
	for (const el of document.body.querySelectorAll(WHAT)) {
		const role = attr(el, "role");
		if (/^(none|presentation)$/.test(role) || getComputedStyle(el).visibility === "hidden")
			continue;
		let off = false;
		for (let p: Element | null = el; p && p !== document.body && !off; p = p.parentElement)
			off = hidden(p);
		if (off || name(el, role)) continue;
		const tag = el.tagName.toLowerCase();
		const type = tag === "input" ? ` type="${(el as HTMLInputElement).type}"` : "";
		const what = `<${tag}${type}${role ? ` role="${role}"` : ""}>`;
		const how =
			tag === "img" || tag === "svg"
				? tag === "img"
					? 'alt (alt="" when it is decoration)'
					: "aria-label or a <title> child"
				: /^(input|select|textarea)$/.test(tag) || /^(combobox|textbox|checkbox|switch)$/.test(role)
					? "a <label>, aria-label or aria-labelledby"
					: "text inside, aria-label or aria-labelledby";
		const r = el.getBoundingClientRect();
		out.push({
			detector: "accessible-name",
			severity: "error",
			message: `${what} has no accessible name: give it ${how}`,
			rect: { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height },
			selector: w.__caSel(el),
		});
	}
	return out;
}
