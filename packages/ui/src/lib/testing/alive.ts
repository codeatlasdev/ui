/**
 * `auditAlive` (#1003): the measurable rules of "alive UI" in one call, for a page in Playwright or a DOM
 * test. The detectors of `@codeatlasdev/ui/testing/detectors` cover R1 (stretched card), R4 (lonely KPI),
 * R5 (repeated empty states), R7 (label measure), R8 (long connector), R9 (row alignment) and R14
 * (proportional digits); this adds R2 (no empty area over a third of the first desktop screen) and R10
 * (a page of at most 2.5 screens).
 *
 * ```ts
 * import { auditAlive } from "@codeatlasdev/ui/testing";
 * expect(await auditAlive(page)).toEqual([]);
 * ```
 */

import {
	type DetectOptions,
	type DetectorName,
	detect,
	type Finding,
	type PlaywrightPageLike,
} from "./detectors.js";
import { pageOf, runnerFor } from "./detectors/runner.js";

/** The detectors {@link auditAlive} runs. */
export const ALIVE_DETECTORS: readonly DetectorName[] = [
	"stretched-card",
	"lonely-kpi",
	"repeated-empty",
	"label-measure",
	"long-connector",
	"row-alignment",
	"proportional-digits",
	"empty-band",
];

/** The two measures of {@link auditAlive} that are not {@link DETECTORS} (R10 and R2): findings under these ids. */
export const ALIVE_MEASURES = ["long-page", "dead-area"] as const;

/** Options of {@link auditAlive}: the detector thresholds, plus R2 and R10. */
export type AliveOptions = Omit<DetectOptions, "only"> & {
	/** R2: the largest empty rectangle of the first desktop screen, as a share of it. @default 1/3 */
	deadAreaShare?: number;
	/** R10: the page height, in screens, from which it is too long to find what matters. @default 2.5 */
	maxScreens?: number;
};

type Measures = { deadAreaShare: number; maxScreens: number; mobileMaxWidth: number };

/**
 * R2 and R10, measured in the page. Self-contained (Playwright serialises it).
 *
 * R2: the first screen, cut into 8px cells, marks every cell under text, a control, an image or an icon
 * (not under a painted box: an empty card is still empty) or a region blank by nature that declares itself
 * (`data-ca-surface`: an editor, a terminal, a canvas); the largest rectangle of free cells is found
 * with the histogram method. Desktop only: a phone shows one column, where a short screen is R10's case.
 */
function measure(o: Measures): Finding[] {
	const out: Finding[] = [];
	window.scrollTo(0, 0);
	const vw = window.innerWidth;
	const vh = window.innerHeight;
	const screens = document.documentElement.scrollHeight / vh;
	if (screens > o.maxScreens + 0.01)
		out.push({
			detector: "long-page",
			severity: "warn",
			message: `the page is ${screens.toFixed(1)} screens tall (over ${o.maxScreens})`,
		});
	if (vw <= o.mobileMaxWidth) return out;

	const root = document.querySelector("main") ?? document.body;
	const box = root.getBoundingClientRect();
	const left = Math.max(0, box.left);
	const top = Math.max(0, box.top);
	const right = Math.min(vw, box.right);
	const bottom = Math.min(vh, Math.max(box.top, box.bottom, vh));
	const cell = 8;
	const cols = Math.ceil((right - left) / cell);
	const rows = Math.ceil((bottom - top) / cell);
	if (cols <= 0 || rows <= 0) return out;
	const busy = new Uint8Array(cols * rows);
	const mark = (r: DOMRect) => {
		if (r.width < 1 || r.height < 1 || r.bottom <= top || r.top >= bottom) return;
		const c0 = Math.max(0, Math.floor((r.left - left) / cell));
		const c1 = Math.min(cols - 1, Math.floor((r.right - left - 0.01) / cell));
		const r0 = Math.max(0, Math.floor((r.top - top) / cell));
		const r1 = Math.min(rows - 1, Math.floor((r.bottom - top - 0.01) / cell));
		for (let y = r0; y <= r1; y++) busy.fill(1, y * cols + c0, y * cols + c1 + 1);
	};
	const shown = (e: Element) => {
		const s = getComputedStyle(e);
		return s.visibility !== "hidden" && s.display !== "none" && Number(s.opacity) > 0.05;
	};
	const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
	const range = document.createRange();
	for (let n = walker.nextNode(); n; n = walker.nextNode()) {
		if (!n.textContent?.trim() || !n.parentElement || !shown(n.parentElement)) continue;
		range.selectNodeContents(n);
		for (const r of range.getClientRects()) mark(r);
	}
	for (const e of root.querySelectorAll(
		"img, svg, canvas, video, iframe, input, select, textarea, button, [role='img'], [role='button'], [data-ca-surface]"
	))
		if (shown(e)) mark(e.getBoundingClientRect());

	// Largest rectangle of free cells: per row, the run of free cells above each column, then the
	// largest rectangle under that histogram (a stack of increasing heights).
	const heights = new Array<number>(cols).fill(0);
	let best = 0;
	for (let y = 0; y < rows; y++) {
		for (let x = 0; x < cols; x++) heights[x] = busy[y * cols + x] ? 0 : heights[x] + 1;
		const stack: number[] = [];
		for (let x = 0; x <= cols; x++) {
			const h = x === cols ? 0 : heights[x];
			while (stack.length && heights[stack[stack.length - 1]] >= h) {
				const top = stack.pop() as number;
				const width = stack.length ? x - stack[stack.length - 1] - 1 : x;
				best = Math.max(best, heights[top] * width);
			}
			stack.push(x);
		}
	}
	const share = (best * cell * cell) / (vw * vh);
	if (share > o.deadAreaShare)
		out.push({
			detector: "dead-area",
			severity: "warn",
			message: `an empty area covers ${Math.round(share * 100)}% of the first screen (over ${Math.round(o.deadAreaShare * 100)}%)`,
		});
	return out;
}

/** Runs the alive detectors and R2/R10 on a Playwright page or on the current window. */
export async function auditAlive(
	target: Window | PlaywrightPageLike,
	opts: AliveOptions = {}
): Promise<Finding[]> {
	const { deadAreaShare = 1 / 3, maxScreens = 2.5, ...thresholds } = opts;
	const found = await detect(target, { ...thresholds, only: ALIVE_DETECTORS });
	const arg: Measures = {
		deadAreaShare,
		maxScreens,
		mobileMaxWidth: thresholds.mobileMaxWidth ?? 500,
	};
	const extra = await runnerFor(pageOf(target))(measure, arg);
	return [...found, ...extra];
}
