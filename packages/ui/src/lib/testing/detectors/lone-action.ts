/**
 * `lone-action` (#2416): on a phone, the first row under a bar that shows the title holds one small labelled button and
 * nothing else: a row of the screen spent on what the bar holds as an icon button. An icon button alone is not
 * reported (nothing is read in it, and the shell's own bar is where it goes); nor are a back link, a filter, a tab or
 * a select, a centred button further down, or a page still loading.
 *
 * It runs in the page (`page.evaluate` sends only this function's source), so it uses nothing from outside.
 */
import type { Finding } from "../detectors.js";

export function craftInPage(): Finding[] {
	const w = window as unknown as {
		__caSel: (e: Element) => string;
		__caSeen: (e: Element) => boolean;
	};
	if (innerWidth >= 600 || scrollY > 1 || document.querySelector("[aria-busy=true]")) return [];
	const stuck = (el: Element | null): boolean =>
		!!el && (/^(sticky|fixed)$/.test(getComputedStyle(el).position) || stuck(el.parentElement));
	const bar = [...document.querySelectorAll("header,[role=banner],.ca-mobile-header")].find(
		(el) => {
			const r = el.getBoundingClientRect();
			return r.top <= 1 && r.height > 0 && r.height < 200 && el.textContent?.trim() && stuck(el);
		}
	);
	if (!bar) return [];
	const under = bar.getBoundingClientRect().bottom;
	const label = (el: Element): string =>
		[...el.childNodes]
			.map((n) => {
				if (n.nodeType === 3) return w.__caSeen(el) ? (n.nodeValue ?? "") : "";
				return n instanceof Element && !/^svg$/i.test(n.tagName) ? label(n) : "";
			})
			.join("")
			.trim();
	const main = document.querySelector("main") ?? document.body;
	const [button] = [...main.querySelectorAll("button,a[href],[role=button]")]
		.filter((el) => !bar.contains(el) && w.__caSeen(el))
		.map((el) => ({ el, r: el.getBoundingClientRect() }))
		.filter(({ r }) => r.height > 0 && r.top >= under - 1)
		.sort((a, b) => a.r.top - b.r.top);
	if (!button) return [];
	const { el, r } = button;
	const text = label(el);
	const pad = getComputedStyle(main);
	const column =
		main.getBoundingClientRect().width -
		(Number.parseFloat(pad.paddingLeft) || 0) -
		(Number.parseFloat(pad.paddingRight) || 0);
	const clear = (c: string) => !c || /^transparent$|^rgba\(.*, ?0\)$|\/ ?0\)$/.test(c);
	const paints = (s: CSSStyleDeclaration) =>
		!clear(s.backgroundColor) ||
		(!!s.backgroundImage && !/^(none(, )?)+$/.test(s.backgroundImage)) ||
		(s.borderTopStyle !== "none" && Number.parseFloat(s.borderTopWidth) > 0);
	// A link drawn as a link is navigation, and so is "Back"; a toggle, a select or a tab is a filter.
	if (
		!text ||
		r.top - under > 64 ||
		r.width >= column / 2 ||
		/^\W*(back|voltar)\b/i.test(el.getAttribute("aria-label") || text) ||
		(el.matches("a:not([role])") && !paints(getComputedStyle(el))) ||
		el.matches(
			"[aria-pressed],[aria-haspopup=listbox],[aria-haspopup=dialog],[role=tab],[role=combobox],[class*=chip]"
		)
	)
		return [];
	let next = Number.POSITIVE_INFINITY;
	for (const other of document.body.querySelectorAll("*")) {
		if (other.contains(el) || el.contains(other) || bar.contains(other) || other.contains(bar))
			continue;
		const s = getComputedStyle(other);
		const drawn =
			/^(img|svg|video|canvas|iframe|input|select|textarea|button|hr|progress)$/i.test(
				other.tagName
			) ||
			[...other.childNodes].some((n) => n.nodeType === 3 && n.nodeValue?.trim()) ||
			paints(s);
		if (!drawn || s.position === "fixed" || !w.__caSeen(other)) continue;
		const b = other.getBoundingClientRect();
		if (b.width <= 0 || b.height <= 0 || b.bottom <= under + 1) continue;
		if (b.top < r.bottom - 1) return [];
		next = Math.min(next, b.top);
	}
	if (next === Number.POSITIVE_INFINITY) return [];
	return [
		{
			detector: "lone-action",
			severity: "warn",
			message: `"${text}" stands alone in a row of ${Math.round(next - under)}px under the bar: make it an icon button in the bar`,
			rect: { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height },
			selector: w.__caSel(el),
		},
	];
}
