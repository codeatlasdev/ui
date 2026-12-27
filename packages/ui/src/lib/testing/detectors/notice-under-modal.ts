/**
 * `notice-under-modal` (#3078): a live region with something to read that sits outside every open modal dialog, so
 * it is painted under the scrim and inert. The audit reports it as `painted-over`. Runs in the page (`page.evaluate` sends only this function's source),
 * so it uses nothing from outside.
 */
import type { Finding } from "../detectors.js";

export function noticeUnderModalInPage(): Finding[] {
	const sel = (window as unknown as { __caSel: (e: Element) => string }).__caSel;
	const modals = [...document.querySelectorAll("dialog:modal")];
	if (!modals.length) return [];
	const out: Finding[] = [];
	const LIVE = "[role=status],[role=alert],[role=log],[aria-live]:not([aria-live=off])";
	for (const el of document.querySelectorAll(LIVE)) {
		// The library's screen reader regions are not drawn.
		if (el.matches("[data-ca-announcer]") || modals.some((m) => m.contains(el))) continue;
		const text = (el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 40);
		const r = el.getBoundingClientRect();
		const cs = getComputedStyle(el);
		if (!text || r.width <= 1 || r.height <= 1 || cs.visibility === "hidden") continue;
		out.push({
			detector: "notice-under-modal",
			severity: "warn",
			message: `"${text}" is under an open dialog: dimmed and cannot be pressed; use <Toaster> or {@attach overModal}`,
			rect: { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height },
			selector: sel(el),
		});
	}
	return out;
}
