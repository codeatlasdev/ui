/**
 * `dead-area` and `long-page` (#1003, #2239), measured in the page.
 *
 * `dead-area`: the first screen, cut into 8px cells, marks every cell under text, a control, an image or an icon (not
 * under a painted box: an empty card is still empty) or a region blank by nature that declares itself
 * (`data-ca-surface`: an editor, a terminal, a canvas) or that the library knows (the column of a `Kanban`, where a card
 * is dropped; the pane of a `MasterDetail` that says what to select, #2287); the largest rectangle of free cells is found with the histogram
 * method. From 900px up: a narrower screen shows one column. Two pages are left alone: one still loading
 * (`aria-busy`), and one that is a single short message set in the middle (an error page, a sign-in card), where the
 * room around it is the composition. A form (two fields to write in, or three of any kind) may leave half of the screen free: what it asks sets
 * its length, and a field added to fill a wide screen is worse than the room. So may a list, under the last of five rows or more: the
 * data ends there (#2278).
 *
 * It is a warning: a short page that is done (a list of three rows, a small settings page) and one nobody finished
 * leave the same hole, and no share of the screen tells them apart.
 *
 * It runs in the page (`page.evaluate` sends only this function's source), so it uses nothing from outside.
 */
import type { Finding } from "../detectors.js";

export type EmptinessOptions = {
	/** `dead-area`: the largest empty rectangle, as a share of the first screen. */
	deadAreaShare: number;
	/** `long-page`: the page height, in screens. */
	maxScreens: number;
	/** `long-page` leaves out a page made to be read (an article, docs, a page with a site footer), which may be long. */
	appOnly: boolean;
};

export function emptinessInPage(o: EmptinessOptions): Finding[] {
	const out: Finding[] = [];
	const vw = window.innerWidth;
	const vh = window.innerHeight;
	const screens = document.documentElement.scrollHeight / vh;
	const read = o.appOnly && document.querySelector("article,.ca-prose,footer,[role=contentinfo]");
	if (screens > o.maxScreens + 0.01 && !read)
		out.push({
			detector: "long-page",
			severity: "warn",
			message: `the page is ${screens.toFixed(1)} screens tall (over ${o.maxScreens})`,
		});
	const root = document.querySelector("main") ?? document.body;
	if (vw < 900 || root.closest("[aria-busy=true]") || root.querySelector("[aria-busy=true]"))
		return out;

	const box = root.getBoundingClientRect();
	const left = Math.max(0, box.left);
	const top = Math.max(0, box.top);
	const right = Math.min(vw, box.right);
	const cell = 8;
	const cols = Math.ceil((right - left) / cell);
	const rows = Math.ceil((vh - top) / cell);
	if (cols <= 0 || rows <= 0) return out;
	const busy = new Uint8Array(cols * rows);
	const used = { l: cols, r: 0, t: rows, b: 0 };
	const mark = (r: DOMRect) => {
		if (r.width < 1 || r.height < 1 || r.bottom <= top || r.top >= vh) return;
		const c0 = Math.max(0, Math.floor((r.left - left) / cell));
		const c1 = Math.min(cols - 1, Math.floor((r.right - left - 0.01) / cell));
		const r0 = Math.max(0, Math.floor((r.top - top) / cell));
		const r1 = Math.min(rows - 1, Math.floor((r.bottom - top - 0.01) / cell));
		if (c1 < c0) return;
		for (let y = r0; y <= r1; y++) busy.fill(1, y * cols + c0, y * cols + c1 + 1);
		used.l = Math.min(used.l, c0);
		used.r = Math.max(used.r, c1 + 1);
		used.t = Math.min(used.t, r0);
		used.b = Math.max(used.b, r1 + 1);
	};
	const shown = (e: Element) => {
		const s = getComputedStyle(e);
		// A switch or a checkbox is a transparent native input over what is drawn (#2290).
		const seen = Number(s.opacity) > 0.05 || e.tagName === "INPUT";
		return s.visibility !== "hidden" && s.display !== "none" && seen;
	};
	let words = 0;
	const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
	const range = document.createRange();
	for (let n = walker.nextNode(); n; n = walker.nextNode()) {
		if (!n.textContent?.trim() || !n.parentElement || !shown(n.parentElement)) continue;
		words += n.textContent.trim().split(/\s+/).length;
		range.selectNodeContents(n);
		for (const r of range.getClientRects()) mark(r);
	}
	for (const e of root.querySelectorAll(
		"img, svg, canvas, video, iframe, input, select, textarea, button, [role='img'], [role='button'], [data-ca-surface], .ca-kanban__list, .ca-md__body[data-empty]:not(:empty)"
	))
		if (shown(e)) mark(e.getBoundingClientRect());

	const sides = Math.abs(used.l - (cols - used.r)) <= cols * 0.08 && used.l > cols * 0.15;
	const middle = used.t > rows * 0.12 && rows - used.b > rows * 0.12;
	if (words > 0 && words <= 60 && sides && middle) return out;

	// Largest rectangle of free cells: per row, the run of free cells above each column, then the
	// largest rectangle under that histogram (a stack of increasing heights).
	const heights = new Array<number>(cols).fill(0);
	let best = 0;
	let rect = { x: 0, y: 0, width: 0, height: 0 };
	for (let y = 0; y < rows; y++) {
		for (let x = 0; x < cols; x++) heights[x] = busy[y * cols + x] ? 0 : heights[x] + 1;
		const stack: number[] = [];
		for (let x = 0; x <= cols; x++) {
			const h = x === cols ? 0 : heights[x];
			while (stack.length && heights[stack[stack.length - 1]] >= h) {
				const tall = heights[stack.pop() as number];
				const from = stack.length ? stack[stack.length - 1] + 1 : 0;
				if (tall * (x - from) <= best) continue;
				best = tall * (x - from);
				rect = {
					x: left + from * cell,
					y: top + (y + 1 - tall) * cell,
					width: (x - from) * cell,
					height: tall * cell,
				};
			}
			stack.push(x);
		}
	}
	const share = (best * cell * cell) / (vw * vh);
	const fields =
		"input:not([type=hidden],[type=search],[type=checkbox],[type=radio]),[role=switch],select,textarea,button[role=combobox],button[aria-haspopup=listbox]";
	const asked = [...root.querySelectorAll(fields)].filter(shown);
	// Two selects over a list are its filters; two fields to write in are a form.
	const form =
		asked.length >= 3 || asked.filter((f) => /^(INPUT|TEXTAREA)$/.test(f.tagName)).length >= 2;
	const listed = [...root.querySelectorAll("tbody tr, li, [role=option]")].filter(shown);
	// The hole starts under the words of the last row, inside the row's own padding.
	const ended =
		listed.length >= 5 && rect.y > (listed.at(-1) as Element).getBoundingClientRect().top;
	const limit = form || ended ? Math.max(o.deadAreaShare, 1 / 2) : o.deadAreaShare;
	if (share > limit)
		out.push({
			detector: "dead-area",
			severity: "warn",
			message: `an empty area of ${Math.round(rect.width)}x${Math.round(rect.height)}px covers ${Math.round(share * 100)}% of the first screen (over ${Math.round(limit * 100)}%)`,
			rect,
		});
	return out;
}
