/**
 * `raw-text`: in the places a person reads (headings, buttons, labels, tabs, menu items, table headers, legends,
 * summaries), a text that is a bare identifier: snake_case (`user_profile`), kebab-case with 2+ lowercase words
 * (`user-profile-card`), a UUID, or a hex id (`utils/raw-text.ts`). Real prose, single words and anything with a space
 * are left alone.
 *
 * A name the user gave is data, not a label the code forgot (#2690): marked with `translate="no"`, `<code>` or
 * `<bdi>`, or editable, it is not judged, and an unmarked kebab-case one, which may be either, only warns.
 *
 * It runs in the page (`page.evaluate` sends only this function's source), so the patterns arrive as an argument.
 */
import type { Finding } from "../detectors.js";

/** `patterns` is `RAW_TEXT`: the UUID first. */
export function rawTextInPage(patterns: readonly RegExp[]): Finding[] {
	const PLACES =
		"h1,h2,h3,h4,h5,h6,[role=heading],button,[role=button],[role=tab],[role=menuitem],label,th,legend,summary";
	// Not on `<html>`, where an app turns the browser's translation off for the whole page.
	const DATA = "[translate=no]:not(html,body),code,bdi,[contenteditable]";
	const w = window as unknown as {
		__caSel: (e: Element) => string;
		__caSeen: (e: Element) => boolean;
	};
	const text = (el: Element) =>
		((el as HTMLElement).innerText || el.textContent || "").replace(/\s+/g, " ").trim();
	const out: Finding[] = [];
	for (const el of document.body.querySelectorAll(PLACES)) {
		const t = text(el);
		if (t.length > 80 || !patterns.some((p) => p.test(t)) || !w.__caSeen(el)) continue;
		const r = el.getBoundingClientRect();
		if (!r.width || el.closest(`[aria-hidden='true'],[inert],${DATA}`)) continue;
		if ([...el.querySelectorAll(DATA)].some((d) => text(d) === t)) continue;
		out.push({
			detector: "raw-text",
			severity: /^[^_]+-[^_]+$/.test(t) && !patterns[0].test(t) ? "warn" : "error",
			message: `"${t}" reads like an internal identifier. Write a label, or mark a name the user gave with translate="no"`,
			rect: { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height },
			selector: w.__caSel(el),
		});
	}
	return out;
}
