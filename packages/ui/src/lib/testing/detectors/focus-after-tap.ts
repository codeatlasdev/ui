/**
 * `focus-after-tap` (#1229): focuses a few controls, activates each with Enter (Playwright's keyboard) or `click()` (this
 * window), and reports the ones that leave the focus on the page body. Focus that moves into what opened is fine, and so
 * is a control the activation removed.
 *
 * An activation that navigates ends the check (#2237): a router puts the focus on the body on purpose, so a screen
 * reader starts at the top of the new page. The controls of the page are tried before those of a `<nav>`, most of which
 * navigate.
 */
import type { Finding, PlaywrightPageLike } from "../detectors.js";
import type { runnerFor } from "./runner.js";

type Tap = { i: number; x: number; y: number; selector: string; label: string };
type TapWindow = Window & {
	__caSel: (e: Element) => string;
	__caSeen: (e: Element) => boolean;
	__caRouted?: boolean;
	navigation?: EventTarget;
};

/** Marks the controls to activate and starts to listen for a navigation. Runs in the page. */
function markInPage(max: number): Tap[] {
	const w = window as unknown as TapWindow;
	w.__caRouted = false;
	// The Navigation API reports what a router does with `history.pushState` too.
	w.navigation?.addEventListener("navigate", () => (w.__caRouted = true), { once: true });
	const all = document.body.querySelectorAll<HTMLElement>(
		"button,a[href],summary,[tabindex]:not([tabindex='-1']):not(input):not(select):not(textarea),[role=button],[role=tab],[role=menuitem]"
	);
	const able = [...all].filter((el) => {
		if (
			el.matches(":disabled,[aria-disabled=true],[data-ca-tap]") ||
			el.closest("[aria-hidden=true],[inert]") ||
			!w.__caSeen(el)
		)
			return false;
		const r = el.getBoundingClientRect();
		if (r.width < 1 || r.height < 1) return false;
		return r.bottom >= 0 && r.top <= innerHeight && r.right >= 0 && r.left <= innerWidth;
	});
	const inNav = (el: Element) => Number(!!el.closest("nav,[role=navigation]"));
	const picked = able.sort((a, b) => inNav(a) - inNav(b)).slice(0, max);
	return picked.map((el, i) => {
		el.setAttribute("data-ca-tap", String(i));
		const r = el.getBoundingClientRect();
		const label = el.textContent?.replace(/\s+/g, " ").trim() || el.getAttribute("aria-label");
		return {
			i,
			x: r.left + r.width / 2,
			y: r.top + r.height / 2,
			selector: w.__caSel(el),
			label: label || el.tagName.toLowerCase(),
		};
	});
}

/** Focuses control `i`: the page's address, or nothing when it did not take the focus. */
function focusInPage(i: number): string {
	const el = document.querySelector<HTMLElement>(`[data-ca-tap="${i}"]`);
	el?.focus();
	return el && el === document.activeElement ? location.href : "";
}

/** Where the focus is after the press of control `i`. */
async function afterInPage([i, before]: readonly [number, string]) {
	// Two frames: a router starts to navigate right after the press.
	const frame = () => new Promise((r) => requestAnimationFrame(r));
	await frame();
	await frame();
	const a = document.activeElement;
	return {
		body: !a || a === document.body || a === document.documentElement,
		gone: !document.querySelector(`[data-ca-tap="${i}"]`),
		routed: !!(window as unknown as TapWindow).__caRouted || location.href !== before,
	};
}

/** `pressed` is told each control before it is activated. */
export async function focusAfterTap(
	page: PlaywrightPageLike | null,
	run: ReturnType<typeof runnerFor>,
	max: number,
	pressed?: (label: string) => void
): Promise<Finding[]> {
	const out: Finding[] = [];
	await run((await import("./tap-guard.js")).guardInPage);
	for (const t of await run(markInPage, max)) {
		const href = await run(focusInPage, t.i);
		// An activation before this one hid or removed it (a sidebar that folds): there is nothing to press.
		if (!href) continue;
		pressed?.(t.label);
		if (page) await page.keyboard.press("Enter");
		else await run(() => (document.activeElement as HTMLElement | null)?.click());
		const after = await run(afterInPage, [t.i, href] as const);
		if (after.routed) break;
		if (after.body && !after.gone)
			out.push({
				detector: "focus-after-tap",
				severity: "error",
				message: `after activating "${t.label}" the focus is on the page body`,
				selector: t.selector,
				rect: { x: t.x - 1, y: t.y - 1, width: 2, height: 2 },
			});
	}
	await run(() => {
		for (const e of document.querySelectorAll("[data-ca-tap]")) e.removeAttribute("data-ca-tap");
	});
	return out;
}
