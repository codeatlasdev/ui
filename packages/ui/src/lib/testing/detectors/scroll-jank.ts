/**
 * `scroll-jank` (#1849): a scroll that stutters. For the page and each scroll box much taller than its window (at
 * most `jankMaxBoxes`), it plays a fling (30 frames of decaying steps, the way a wheel or a flicked finger
 * slows down) and four PageDown jumps, one step a frame, and measures the longest frame, the long tasks (Chromium
 * reports them; WebKit has no `longtask` entry, so only frames count there) and how much the content height moved
 * while it scrolled (a virtual list that re-measures rows under the finger makes the page jump). Each scroll box
 * gets its position back.
 *
 * Timing depends on the machine, so this detector is opt-in: `detectPage` runs it only when `only` names it, and
 * every finding is a warning. Runs in the page (`page.evaluate` sends only this function's source).
 */
import type { Finding } from "../detectors.js";

export async function scrollJankInPage(o: {
	frameMs: number;
	driftPx: number;
	max: number;
}): Promise<Finding[]> {
	const sel = (window as unknown as { __caSel: (e: Element) => string }).__caSel;
	const out: Finding[] = [];
	const root = document.scrollingElement ?? document.documentElement;
	const tall = (e: Element) => e.scrollHeight > e.clientHeight + innerHeight / 2;
	const shown = (e: Element) => {
		const r = e.getBoundingClientRect();
		return r.width > 0 && r.height > 100 && getComputedStyle(e).visibility !== "hidden";
	};
	const boxes = [
		...(tall(root) ? [root] : []),
		...[...document.body.querySelectorAll("*")].filter(
			(e) => /auto|scroll/.test(getComputedStyle(e).overflowY) && tall(e) && shown(e)
		),
	].slice(0, o.max);
	const frame = () => new Promise<number>((r) => requestAnimationFrame(() => r(performance.now())));
	const longtask = PerformanceObserver.supportedEntryTypes?.includes("longtask");
	for (const el of boxes) {
		const start = el.scrollTop;
		const h0 = el.scrollHeight;
		const tasks: number[] = [];
		const obs = longtask
			? new PerformanceObserver((l) => tasks.push(...l.getEntries().map((e) => e.duration)))
			: null;
		obs?.observe({ type: "longtask" });
		const gaps: number[] = [];
		let drift = 0;
		let t = await frame();
		const step = async (dy: number) => {
			el.scrollBy(0, dy);
			const now = await frame();
			drift = Math.max(drift, Math.abs(el.scrollHeight - h0));
			gaps.push(now - t);
			t = now;
		};
		try {
			for (let i = 0, d = 120; i < 30; i++, d *= 0.92) await step(d);
			for (let i = 0; i < 4; i++) await step(el.clientHeight * 0.875);
		} finally {
			obs?.disconnect();
			el.scrollTop = start;
		}
		const worst = Math.max(...gaps);
		const over = gaps.filter((g) => g > o.frameMs).length;
		const why = [
			...(worst > o.frameMs
				? [
						`its longest frame took ${Math.round(worst)}ms (${over} of ${gaps.length} over ${o.frameMs}ms)`,
					]
				: []),
			...(tasks.length
				? [`${tasks.length} long tasks ran (the longest ${Math.round(Math.max(...tasks))}ms)`]
				: []),
			...(drift > o.driftPx ? [`its content height moved ${Math.round(drift)}px`] : []),
		];
		if (!why.length) continue;
		const r = el.getBoundingClientRect();
		out.push({
			detector: "scroll-jank",
			severity: "warn",
			message: `Scrolling ${el === root ? "the page" : `<${el.tagName.toLowerCase()}>`} stutters: ${why.join("; ")}`,
			rect: { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height },
			selector: sel(el),
		});
	}
	return out;
}
