/**
 * `notice-under-modal` (#3078): a live region with something to read that sits outside every open modal dialog, so
 * it is painted under the scrim and inert. A notice that was there when the modal opened stays below, rightly, and
 * {@link observeModalBirths} remembers it. The audit reports the rest as `painted-over`. Both run in the page, so
 * they use nothing from outside.
 */
import type { Finding } from "../detectors.js";

/** Before navigation: notes which live regions had text when each modal opened. New text is a new notice. */
export function observeModalBirths(): void {
	const LIVE = "[role=status],[role=alert],[role=log],[aria-live]:not([aria-live=off])";
	const older = new WeakSet<Element>();
	const seen = new WeakSet<Element>();
	(window as unknown as { __caOlder: WeakSet<Element> }).__caOlder = older;
	new MutationObserver((changes) => {
		for (const c of changes) {
			if (c.type === "attributes") continue;
			const at = c.target instanceof Element ? c.target : c.target.parentElement;
			const region = at?.closest(LIVE);
			if (region) older.delete(region);
		}
		for (const modal of document.querySelectorAll("dialog:modal")) {
			if (seen.has(modal)) continue;
			seen.add(modal);
			for (const el of document.querySelectorAll(LIVE)) if (el.textContent?.trim()) older.add(el);
		}
	}).observe(document, {
		subtree: true,
		childList: true,
		characterData: true,
		attributes: true,
		attributeFilter: ["open"],
	});
}

export function noticeUnderModalInPage(): Finding[] {
	const older = (window as unknown as { __caOlder?: WeakSet<Element> }).__caOlder;
	const sel = (window as unknown as { __caSel: (e: Element) => string }).__caSel;
	const modals = [...document.querySelectorAll("dialog:modal")];
	if (!modals.length) return [];
	const out: Finding[] = [];
	const LIVE = "[role=status],[role=alert],[role=log],[aria-live]:not([aria-live=off])";
	for (const el of document.querySelectorAll(LIVE)) {
		// The library's screen reader regions are not drawn.
		if (el.matches("[data-ca-announcer]") || older?.has(el) || modals.some((m) => m.contains(el)))
			continue;
		const text = (el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 40);
		const r = el.getBoundingClientRect();
		const cs = getComputedStyle(el);
		if (!text || r.width <= 1 || r.height <= 1 || cs.visibility === "hidden") continue;
		out.push({
			detector: "notice-under-modal",
			severity: "warn",
			message: `"${text}" is under an open dialog: dimmed and cannot be pressed; use <Toaster>`,
			rect: { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height },
			selector: sel(el),
		});
	}
	return out;
}
