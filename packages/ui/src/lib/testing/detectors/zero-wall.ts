/**
 * `zero-wall` (#2235): two or more numbers that all read zero beside a chart with nothing in it. Together they take most
 * of the first screen to say "nothing yet", and none of them says what to do about it.
 *
 * The group is the smallest box around the chart that holds two large numbers. One number that is not zero is data, and
 * the group is left alone; so is a chart whose empty box holds the app's own content (`emptyState`).
 *
 * It runs in the page (`page.evaluate` sends only this function's source), so it uses nothing from outside.
 */
import type { Finding } from "../detectors.js";

export function zeroWallInPage(): Finding[] {
	const w = window as unknown as {
		__caSel: (e: Element) => string;
		__caSeen: (e: Element) => boolean;
	};
	const out: Finding[] = [];
	const own = (el: Element) =>
		[...el.childNodes].map((n) => (n.nodeType === 3 ? n.nodeValue : "")).join("");
	// "0", "0%", "R$ 0,00", "0 min": digits, all of them zero, and at most a unit around them.
	const large = [...document.body.querySelectorAll("*")].filter(
		(el) =>
			/^\D{0,4}\d[\d.,\s]*\D{0,6}$/.test(own(el).trim()) &&
			Number.parseFloat(getComputedStyle(el).fontSize) >= 18 &&
			w.__caSeen(el)
	);
	if (large.length < 2) return out;
	const seen = new Set<Element>();
	for (const chart of document.querySelectorAll('[data-ca-chart-state="empty"]')) {
		if (!w.__caSeen(chart)) continue;
		let box = chart.parentElement;
		while (box && box !== document.body && large.filter((n) => box?.contains(n)).length < 2)
			box = box.parentElement;
		if (!box || box === document.body || seen.has(box)) continue;
		seen.add(box);
		const numbers = large.filter((n) => box.contains(n));
		if (numbers.some((n) => /[1-9]/.test(own(n)))) continue;
		const r = box.getBoundingClientRect();
		out.push({
			detector: "zero-wall",
			severity: "warn",
			message: `${numbers.length} numbers that read zero and an empty chart say the same thing`,
			rect: { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height },
			selector: w.__caSel(box),
		});
	}
	return out;
}
