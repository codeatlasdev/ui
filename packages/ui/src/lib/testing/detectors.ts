import { RAW_TEXT } from "../utils/raw-text.js";
import { askedDetectors, bySeverity, pageOf, runnerFor } from "./detectors/runner.js";
import { sidewaysInPage } from "./detectors/sideways.js";

/**
 * UI detectors (#1290): `@codeatlasdev/ui/testing/detectors`. Eighteen checks that run on ANY page
 * (nothing here knows the kit's DOM), in Chromium and WebKit, from Playwright or from a DOM test:
 *
 * ```ts
 * await page.addInitScript(observeShifts); // before navigation: the `cls` detector reads it
 * await page.goto("/");
 * expect(await detect(page)).toEqual([]);
 * ```
 *
 * Every detector is a heuristic written down next to it, and each favours a missed finding over a
 * false one: a gate that cries wolf is switched off. Thresholds are options of {@link detect}.
 * The detectors read the page and do not change it, apart from scrolling to the top and, for
 * `focus-after-tap`, focusing and activating a few controls, so run them after the screenshot.
 */

/**
 * One problem a detector found. `message` is what was measured; the rule's check, why and fix are in the
 * registry: `(await detect(page)).map(explain)` with `explain` of `@codeatlasdev/ui/rules`. `rect` is in
 * document coordinates.
 */
export type Finding = {
	detector: string;
	severity: "error" | "warn";
	message: string;
	rect?: DOMRectInit;
	selector?: string;
	/** The rule of the registry, when the detector reports under more than one (`target-size-coarse`); else the detector's own. */
	rule?: string;
	/** Dev builds only: where the element is written, from its `__svelte_meta`. `column` counts from 1. */
	source?: { file: string; line: number; column: number };
	/** Where the defect lives: the app's composition, the library (a `ca-*` element with no override of the app), or unknown. */
	owner?: "app" | "library" | "unknown";
	/** The viewport a check that resizes it measured at. */
	viewport?: { width: number; height: number };
};

/** Every detector, in the order {@link detect} runs them. */
export const DETECTORS = [
	"sideways-scroll", // #1736: first, the cause of what the others measure on a page too wide
	"empty-band", // #1290
	"gutter",
	"sibling-overlap",
	"raw-text",
	"action-hierarchy",
	"cls",
	"focus-after-tap",
	// #1003: the DOM-measurable rules of "alive UI" (R1, R4, R5, R7, R8, R9, R14)
	"stretched-card",
	"lonely-kpi",
	"repeated-empty",
	"label-measure",
	"control-wrap",
	"glued-panel",
	"optical-center",
	"long-connector",
	"row-alignment",
	"proportional-digits",
	"truncated-with-room", // #1085: finish ("done with care")
	"edge-mismatch",
	"tight-stack",
	"status-as-action",
] as const;

/** The name of a detector: a value of {@link DETECTORS}. */
export type DetectorName = (typeof DETECTORS)[number];

/** Thresholds. Every one can be overridden through `detect(page, { … })`. */
export const DEFAULTS = {
	/** `empty-band`: the longest stretch of page height with nothing in it. 490px at 390 wide is the band of #1084. */
	emptyBandPx: 490,
	/** `empty-band`: on a viewport wider than `mobileMaxWidth` the band is at least this share of a screen. */
	emptyBandScreens: 0.6,
	/** `gutter`: the smallest distance between content and the viewport edge (#1154). */
	gutterPx: 12,
	/** `gutter` and `empty-band`: viewports up to this width are phones. */
	mobileMaxWidth: 500,
	/** `sibling-overlap`: shared area, in px², from which two in-flow siblings overlap... */
	overlapMinPx2: 16,
	/** ...and the share of the smaller box that must be covered as well. */
	overlapMinShare: 0.15,
	/** `cls`: the sum of the layout shifts that fails; Google's "good" is 0.1. */
	clsError: 0.1,
	/** `cls`: the sum from which a warning is given. */
	clsWarn: 0.02,
	/** `focus-after-tap`: how many controls are activated at most. */
	tapMax: 6,
	/** `stretched-card` (R1): a card whose content fills less than this share of its box... */
	stretchFill: 0.4,
	/** ...and is at least this tall, beside a card that is full. */
	stretchMinPx: 160,
	/** `lonely-kpi` (R4): the smallest font size, in px, of a number that makes a tile a KPI. */
	kpiMinFontPx: 20,
	/** `label-measure` (R7): the narrowest column, in ch, a wrapping label may have... */
	labelMinCh: 20,
	/** ...and the most lines it may take. */
	labelMaxLines: 3,
	/** `long-connector` (R8): a connector longer than this many times the average label... */
	connectorMaxRatio: 4,
	/** ...or taking more than this share of its row. */
	connectorMaxShare: 0.25,
	/** `row-alignment` (R9) and `edge-mismatch`: the px two edges may differ and still be one edge. */
	alignTolerancePx: 2,
	/** `row-alignment`: the fewest rows that make a list. */
	rowMinRows: 3,
	/** `truncated-with-room`: the free px beside a truncated text from which it did not have to be cut. */
	truncRoomPx: 24,
	/** `edge-mismatch`: the fewest stacked fields that make a group. */
	edgeMinFields: 3,
	/** `optical-center`: how far, in px, a control's capitals may sit from its vertical center. Half a pixel is
	 * the rounding floor of a line box; past one pixel the eye sees a label riding high or low. */
	opticalMaxPx: 1,
	/** `glued-panel`: the least room, in px, between a tab list and the first thing its panel paints. */
	panelGapPx: 8,
	/** `tight-stack`: the smallest gap, in px, between two stacked fields (with their labels). */
	stackMinPx: 8,
	/** `status-as-action`: a status as tall as this share of a button beside it reads as a button. */
	statusActionShare: 0.9,
	/** `status-as-action`: how far, in px, a button may be from the status and still be "beside" it. */
	statusActionNearPx: 64,
};

/** The thresholds of {@link DEFAULTS}. */
export type DetectorThresholds = typeof DEFAULTS;

/** Options of {@link detect}: which detectors to run and any threshold. */
export type DetectOptions = Partial<DetectorThresholds> & {
	/** Run only these detectors (names of {@link DETECTORS}); an unknown name throws. */
	only?: readonly string[];
};

/** What {@link detect} needs of a Playwright `Page`: `evaluate` and a keyboard. Any page-like object fits. */
export interface PlaywrightPageLike {
	evaluate: (fn: (arg: never) => unknown, arg?: unknown) => Promise<unknown>;
	keyboard: { press: (key: string) => Promise<void> };
}

interface ShiftLog {
	total: number;
	entries: { value: number; selector: string | null; rect?: DOMRectInit }[];
	native: boolean;
}

/**
 * Records every layout shift with the node that moved, for the `cls` detector. Register it in the
 * page BEFORE it loads (`await page.addInitScript(observeShifts)`) so the shifts of the load are
 * seen; in a DOM test call it once, before the content that shifts is added. It counts the shifts
 * from the moment it runs.
 *
 * Chromium reports them itself (`layout-shift` entries, with the moved nodes). WebKit has no such
 * entry type, so there the same quantity is measured by hand, following the spec: once per frame,
 * the outermost in-flow box that moved (a block that moves takes its children along, they are not
 * counted again) scores the viewport share of its old and new place times the longest distance it
 * moved over the viewport's longer side. Boxes are compared in DOCUMENT coordinates, because
 * scrolling moves everything in the viewport and shifts nothing. The moved box with the largest
 * area is the source. Moves within 500ms of a pointer or key input are expected and are not counted,
 * like the native ones.
 *
 * Self-contained (Playwright serialises it): it uses nothing from outside this function.
 */
export function observeShifts(): void {
	const w = window as unknown as { __caShifts?: ShiftLog };
	if (w.__caShifts) return;
	const rec: ShiftLog = { total: 0, entries: [], native: false };
	w.__caShifts = rec;
	const sel = (el: Element | null): string | null => {
		if (!el || el.nodeType !== 1) return null;
		if (el.id) return `#${CSS.escape(el.id)}`;
		const parts: string[] = [];
		for (let n: Element | null = el; n?.parentElement; n = n.parentElement) {
			const t = n.getAttribute("data-testid");
			if (t) {
				parts.unshift(`[data-testid="${t}"]`);
				break;
			}
			let i = 1;
			for (let s = n.previousElementSibling; s; s = s.previousElementSibling)
				if (s.tagName === n.tagName) i++;
			parts.unshift(`${n.tagName.toLowerCase()}:nth-of-type(${i})`);
			if (parts.length > 3 && document.querySelectorAll(parts.join(" > ")).length < 2) break;
		}
		return parts.join(" > ");
	};
	if (PerformanceObserver.supportedEntryTypes?.includes("layout-shift")) {
		rec.native = true;
		new PerformanceObserver((list) => {
			for (const e of list.getEntries() as unknown as {
				value: number;
				hadRecentInput: boolean;
				sources?: { node: Node | null; currentRect: DOMRectReadOnly }[];
			}[]) {
				if (e.hadRecentInput) continue;
				rec.total += e.value;
				const s = (e.sources ?? []).find((x) => x.node && x.node.nodeType === 1) ?? e.sources?.[0];
				const r = s?.currentRect;
				rec.entries.push({
					value: e.value,
					selector: s ? sel(s.node as Element | null) : null,
					rect: r ? { x: r.x, y: r.y, width: r.width, height: r.height } : undefined,
				});
			}
		}).observe({ type: "layout-shift" });
		return;
	}
	// Fallback (WebKit): sample the boxes in the viewport once per frame.
	let lastInput = -1e9;
	for (const t of ["pointerdown", "keydown", "touchstart", "mousedown"])
		addEventListener(t, () => (lastInput = performance.now()), { capture: true, passive: true });
	type Pos = { top: number; bottom: number; left: number; right: number };
	type Moved = { el: Element; o: Pos; r: Pos; area?: number };
	let prev = new Map<Element, Pos>();
	const tick = () => {
		const vw = innerWidth;
		const vh = innerHeight;
		const now = new Map<Element, Pos>();
		const moved: Moved[] = [];
		const sx = scrollX;
		const sy = scrollY;
		const doc = (b: DOMRect): Pos => ({
			top: b.top + sy,
			bottom: b.bottom + sy,
			left: b.left + sx,
			right: b.right + sx,
		});
		// In the viewport NOW, in document coordinates (a box that scrolled out is not on screen).
		const inView = (b: Pos) =>
			b.bottom - sy > 0 && b.top - sy < vh && b.right - sx > 0 && b.left - sx < vw;
		const walk = (el: Element) => {
			for (const c of el.children) {
				if (/^(SCRIPT|STYLE|LINK|META|NOSCRIPT|TEMPLATE|HEAD)$/.test(c.tagName)) continue;
				const cs = getComputedStyle(c);
				if (
					cs.display === "none" ||
					cs.visibility === "hidden" ||
					cs.position === "fixed" ||
					cs.position === "absolute"
				)
					continue;
				const b = c.getBoundingClientRect();
				if (b.width <= 0 || b.height <= 0) continue;
				const r = doc(b);
				now.set(c, r);
				const o = prev.get(c);
				if (o && (o.top !== r.top || o.left !== r.left) && (inView(o) || inView(r))) {
					moved.push({ el: c, o, r });
					// Its children moved with it: do not count them again.
					for (const d of c.querySelectorAll("*")) {
						const dr = d.getBoundingClientRect();
						if (dr.width > 0) now.set(d, doc(dr));
					}
					continue;
				}
				walk(c);
			}
		};
		if (document.body) walk(document.body);
		if (moved.length && performance.now() - lastInput >= 500) {
			// One frame, one score: the viewport share of every moved box (old and new place) times
			// the longest distance any of them travelled over the viewport's longer side.
			let area = 0;
			let dist = 0;
			let worst: Moved = moved[0];
			for (const m of moved) {
				const top = Math.max(0, Math.min(m.o.top, m.r.top) - sy);
				const bottom = Math.min(vh, Math.max(m.o.bottom, m.r.bottom) - sy);
				const left = Math.max(0, Math.min(m.o.left, m.r.left) - sx);
				const right = Math.min(vw, Math.max(m.o.right, m.r.right) - sx);
				const a = Math.max(0, bottom - top) * Math.max(0, right - left);
				area += a;
				dist = Math.max(dist, Math.abs(m.r.top - m.o.top), Math.abs(m.r.left - m.o.left));
				if (worst.area === undefined || a >= worst.area) worst = { ...m, area: a };
			}
			const value = Math.min(1, area / (vw * vh)) * (dist / Math.max(vw, vh));
			if (value > 0) {
				rec.total += value;
				rec.entries.push({
					value,
					selector: sel(worst.el),
					rect: {
						x: worst.r.left,
						y: worst.r.top,
						width: worst.r.right - worst.r.left,
						height: worst.r.bottom - worst.r.top,
					},
				});
			}
		}
		prev = now;
		requestAnimationFrame(tick);
	};
	requestAnimationFrame(tick);
}

/** A control `focus-after-tap` activates. */
interface Tap {
	i: number;
	x: number;
	y: number;
	selector: string;
	label: string;
}

/**
 * Every static detector, and the controls `focus-after-tap` will activate. Runs in the page and
 * only reads. Self-contained: Playwright serialises it, so it may not use anything from outside.
 */
function inPage([only, o, rawText]: [
	readonly string[] | null,
	DetectorThresholds,
	readonly RegExp[],
]): {
	findings: Finding[];
	taps: Tap[];
} {
	const want = (name: DetectorName) => !only || only.includes(name);
	const out: Finding[] = [];
	const vw = window.innerWidth;
	const vh = window.innerHeight;
	const de = document.documentElement;
	const pageH = Math.max(de.scrollHeight, vh);
	const sx = window.scrollX;
	const sy = window.scrollY;
	type El = Element;

	const sel = (el: El): string => {
		if (el.id && document.querySelectorAll(`#${CSS.escape(el.id)}`).length === 1)
			return `#${CSS.escape(el.id)}`;
		const parts: string[] = [];
		for (let n: El | null = el; n?.parentElement; n = n.parentElement) {
			const t = n.getAttribute("data-testid");
			if (t) {
				parts.unshift(`[data-testid="${t}"]`);
				break;
			}
			let i = 1;
			for (let s = n.previousElementSibling; s; s = s.previousElementSibling)
				if (s.tagName === n.tagName) i++;
			parts.unshift(`${n.tagName.toLowerCase()}:nth-of-type(${i})`);
			// Four levels, more until they name one element (#1748: a page of alike demos matched eight).
			if (parts.length > 3 && document.querySelectorAll(parts.join(" > ")).length < 2) break;
		}
		return parts.join(" > ");
	};
	const box = (el: El): DOMRectInit => {
		const r = el.getBoundingClientRect();
		return { x: r.left + sx, y: r.top + sy, width: r.width, height: r.height };
	};
	const visible = (el: El): boolean => {
		const cs = getComputedStyle(el);
		if (cs.display === "none" || cs.visibility === "hidden" || cs.visibility === "collapse")
			return false;
		if (parseFloat(cs.opacity) === 0) return false;
		if (el.closest("[hidden],[aria-hidden='true'],[inert]")) return false;
		const r = el.getBoundingClientRect();
		// A 1x1 box that is clipped is visually hidden on purpose (`ca-sr-only`, the live region of `announce()`).
		if (
			r.width <= 1 &&
			r.height <= 1 &&
			(cs.clipPath !== "none" || cs.clip !== "auto" || cs.overflow !== "visible")
		)
			return false;
		return r.width > 0 && r.height > 0;
	};
	const ownText = (el: El): string => {
		let t = "";
		for (const n of el.childNodes) if (n.nodeType === 3) t += n.nodeValue;
		return t.replace(/\s+/g, " ").trim();
	};
	const text = (el: El): string =>
		((el as HTMLElement).innerText || el.textContent || "").replace(/\s+/g, " ").trim();
	const add = (
		detector: DetectorName,
		severity: "error" | "warn",
		message: string,
		el: El | null,
		rect?: DOMRectInit
	) =>
		out.push({
			detector,
			severity,
			message,
			...(rect || el ? { rect: rect ?? box(el as El) } : {}),
			...(el ? { selector: sel(el) } : {}),
		});
	const px = (v: string) => parseFloat(v) || 0;
	const num = (n: number) => Math.round(n);
	// The span [l, r] of `el` (viewport x) as the screen shows it. A horizontal scroller (`overflow-x` auto or
	// scroll) shows only its own box at its scroll position: what lies past it is reached by scrolling, not
	// cut, so the span is clamped to it. A side clamped by a scroller flush with the viewport has no edge of
	// its own to judge (the items run under the scroller's): it goes 1e9 px away, out of every distance and
	// every cut test. Under `hidden` or `clip` nothing scrolls, and the span is left as it is (#1642).
	// The strip's edge is its content box: padding cancelled by a negative margin is hit room for touch
	// (ScrollRow), not where the strip's items stop being on screen.
	const scrolled = (el: El, l: number, r: number): [number, number] => {
		for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
			const cs = getComputedStyle(p);
			if (!/auto|scroll/.test(cs.overflowX)) continue;
			const box = p.getBoundingClientRect().left + p.clientLeft;
			const pl = box + Number.parseFloat(cs.paddingLeft);
			const pr = box + p.clientWidth - Number.parseFloat(cs.paddingRight);
			if (l < pl - 0.5) l = Math.abs(box) <= 0.5 ? 1e9 : pl;
			if (r > pr + 0.5) r = Math.abs(box + p.clientWidth - vw) <= 0.5 ? -1e9 : pr;
		}
		return [l, r];
	};

	const all = [...document.body.querySelectorAll("*")].filter(
		(el) => !/^(SCRIPT|STYLE|LINK|META|NOSCRIPT|TEMPLATE|HEAD)$/.test(el.tagName)
	);
	const vis = all.filter(visible);
	const textLeaves = vis.filter((el) => ownText(el) !== "");
	const leavesIn = (el: El) => textLeaves.filter((l) => el.contains(l));
	const shown = new Set(vis);
	// The text a person sees in `el`: a `ca-sr-only` label inside lays its text out past its clip (#1748).
	const seenRects = (el: El): DOMRect[] => {
		const rects: DOMRect[] = [];
		const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
		for (let n = walk.nextNode(); n; n = walk.nextNode()) {
			if (!n.nodeValue?.trim() || !shown.has(n.parentElement as El)) continue;
			const range = document.createRange();
			range.selectNodeContents(n);
			rects.push(...[...range.getClientRects()].filter((r) => r.width > 0));
		}
		return rects;
	};

	// What counts as content: an element that draws something itself, a run of its own text, media,
	// a form control, or a painted background/border. A bare wrapper (`<div>` around other things)
	// is not content: it must not hide an empty stretch it merely spans.
	const MEDIA =
		/^(IMG|VIDEO|CANVAS|SVG|PICTURE|IFRAME|OBJECT|EMBED|INPUT|SELECT|TEXTAREA|BUTTON|PROGRESS|METER|HR)$/;
	const isMedia = (el: El) => MEDIA.test(el.tagName.toUpperCase());
	const paints = (el: El): boolean => {
		const cs = getComputedStyle(el);
		const bg = cs.backgroundColor;
		const painted = bg && bg !== "transparent" && !/rgba\(\s*\d+,\s*\d+,\s*\d+,\s*0\s*\)/.test(bg);
		return !!(
			painted ||
			(cs.backgroundImage && cs.backgroundImage !== "none") ||
			["Top", "Right", "Bottom", "Left"].some(
				(s) =>
					px(cs[`border${s}Width` as "borderTopWidth"]) > 0 &&
					cs[`border${s}Style` as "borderTopStyle"] !== "none"
			)
		);
	};
	const isContent = (el: El) =>
		isMedia(el) || ownText(el) !== "" || (el.children.length === 0 && paints(el));

	// ── empty-band ────────────────────────────────────────────────────────────────────────────────
	// Heuristic: collect the vertical spans of every content element, merge them, and the longest
	// uncovered stretch between 0 and the page height is the band. A tall painted section with
	// nothing in it still counts as empty (the paint is the hole's wallpaper): only a section whose
	// *children* draw something covers it. Fixed-position bars are ignored (they sit over the page).
	if (want("empty-band")) {
		const limit =
			vw <= o.mobileMaxWidth
				? o.emptyBandPx
				: Math.max(o.emptyBandPx, Math.round(o.emptyBandScreens * vh));
		const spans: [number, number][] = [];
		for (const el of vis) {
			if (!isContent(el)) continue;
			if (getComputedStyle(el).position === "fixed") continue;
			const r = box(el) as { y: number; height: number };
			if (r.height <= 0) continue;
			// A leaf that only paints and spans over a third of the page is the hole's own background.
			if (!isMedia(el) && ownText(el) === "" && r.height > pageH / 3) continue;
			spans.push([r.y, r.y + r.height]);
		}
		spans.sort((a, b) => a[0] - b[0]);
		let cursor = 0;
		let best = { from: 0, to: 0 };
		for (const [a, b] of spans) {
			if (a - cursor > best.to - best.from) best = { from: cursor, to: a };
			cursor = Math.max(cursor, b);
		}
		if (pageH - cursor > best.to - best.from) best = { from: cursor, to: pageH };
		const len = best.to - best.from;
		// The trailing stretch is only a band when content follows nothing at all: a short page that
		// simply ends is not "an empty band", the page's height is what the viewport gives it.
		const trailing = best.to === pageH && best.from === cursor && cursor <= vh;
		if (len >= limit && !trailing)
			add(
				"empty-band",
				"error",
				`${num(len)}px of the page (from y=${num(best.from)} to y=${num(best.to)}) hold no content; the limit is ${limit}px at ${vw}px wide`,
				null,
				{ x: 0, y: best.from, width: vw, height: len }
			);
	}

	// ── gutter ────────────────────────────────────────────────────────────────────────────────────
	// Heuristic (phone widths only): text, controls and media stay `gutterPx` away from the viewport
	// edge. A full-bleed image or video may touch the edges; for a full-width text block the text's
	// own box is measured, not the (padded or not) element's.
	if (want("gutter") && vw <= o.mobileMaxWidth) {
		const seen = new Set<El>();
		for (const el of vis) {
			const tag = isMedia(el) ? el.tagName.toUpperCase() : "";
			if (!(ownText(el) !== "" || (tag && tag !== "HR" && tag !== "PROGRESS"))) continue;
			const r = el.getBoundingClientRect();
			if (r.width >= vw * 0.96 && (!ownText(el) || r.left <= 0.5) && tag) continue;
			let from = r.left;
			let to = r.right;
			// A control with a label is measured by its text, whether the text is its own or sits in a label
			// element inside it (`.ca-btn__label`): the markup of a component must not change the verdict.
			if (ownText(el) || (tag === "BUTTON" && text(el) !== "")) {
				const rr = seenRects(el);
				if (rr.length) {
					from = Math.min(...rr.map((x) => x.left));
					to = Math.max(...rr.map((x) => x.right));
					// Text that overflows a clipping box is not on screen beyond it.
					if (getComputedStyle(el).overflowX !== "visible") {
						from = Math.max(from, r.left);
						to = Math.min(to, r.right);
					}
				}
			}
			if (r.right < 0 || r.left > vw) continue; // off-screen on purpose (a carousel, a drawer)
			// Clipped away by a horizontal scroller it sits in (the next slide of a swipe track): its text is not on screen either.
			let clipped = false;
			for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
				if (getComputedStyle(p).overflowX === "visible") continue;
				const c = p.getBoundingClientRect();
				if (from >= c.right - 0.5 || to <= c.left + 0.5) {
					clipped = true;
					break;
				}
			}
			if (clipped) continue;
			// Inside a scroll strip, the side its box cuts is the strip's edge: the strip keeps the gutter,
			// unless it is full-bleed (flush with the viewport), and the items run under its edge.
			const [left, end] = scrolled(el, from, to);
			const right = vw - end;
			const edge = Math.min(left, right);
			if (edge < o.gutterPx && !seen.has(el)) {
				seen.add(el);
				add(
					"gutter",
					"error",
					`${edge.toFixed(1)}px from the ${left <= right ? "left" : "right"} edge of a ${vw}px viewport (at least ${o.gutterPx}px)`,
					el
				);
			}
		}
	}

	// ── sibling-overlap ───────────────────────────────────────────────────────────────────────────
	// Heuristic: two element children of the same parent, both in normal flow (not absolute/fixed/
	// sticky, not floated, not dialogs, tooltips, menus), that share an area of at least
	// `overlapMinPx2` AND `overlapMinShare` of the smaller box. Negative margins and transforms are
	// how a layout bug produces this; deliberate stacking uses positioning, which is skipped. An inline
	// element that wraps is measured by its line boxes: its bounding box spans lines it does not paint.
	if (want("sibling-overlap")) {
		const OVERLAY =
			"[role=dialog],[role=alertdialog],[role=tooltip],[role=menu],[role=listbox],[popover],dialog";
		const flows = (el: El) => {
			const cs = getComputedStyle(el);
			return (
				!["absolute", "fixed", "sticky"].includes(cs.position) &&
				cs.float === "none" &&
				!el.matches(OVERLAY) &&
				visible(el)
			);
		};
		const frags = (el: El): DOMRect[] =>
			getComputedStyle(el).display === "inline"
				? [...el.getClientRects()]
				: [el.getBoundingClientRect()];
		const parents = new Set(vis.map((e) => e.parentElement).filter((p): p is HTMLElement => !!p));
		for (const p of parents) {
			// Inside an SVG, shapes are placed by coordinates and overlap by design: a drawing, not a layout.
			if (p.closest("svg")) continue;
			const kids = [...p.children].filter(flows);
			for (let i = 0; i < kids.length; i++)
				for (let j = i + 1; j < kids.length; j++) {
					const fa = frags(kids[i]);
					const fb = frags(kids[j]);
					let w = 0;
					let h = 0;
					let at = { x: 0, y: 0 };
					for (const ra of fa)
						for (const rb of fb) {
							const fw = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
							const fh = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
							if (fw > 0 && fh > 0 && fw * fh > w * h) {
								w = fw;
								h = fh;
								at = { x: Math.max(ra.left, rb.left), y: Math.max(ra.top, rb.top) };
							}
						}
					if (w <= 0 || h <= 0) continue;
					const a = kids[i].getBoundingClientRect();
					const b = kids[j].getBoundingClientRect();
					const area = w * h;
					const small = Math.min(a.width * a.height, b.width * b.height);
					if (area >= o.overlapMinPx2 && small > 0 && area / small >= o.overlapMinShare)
						add(
							"sibling-overlap",
							"error",
							`${sel(kids[i])} and ${sel(kids[j])} overlap by ${num(w)}x${num(h)}px (${num((100 * area) / small)}% of the smaller)`,
							kids[j],
							{ x: at.x + sx, y: at.y + sy, width: w, height: h }
						);
				}
		}
	}

	// ── raw-text ──────────────────────────────────────────────────────────────────────────────────
	// Heuristic: in the places a person reads (headings, buttons, labels, tabs, menu items, table
	// headers, legends, summaries), a text that is a bare identifier: snake_case (`user_profile`),
	// kebab-case with 2+ lowercase words (`user-profile-card`), a UUID, or a hex id (`utils/raw-text.ts`). Real
	// prose, single words and anything with a space are left alone.
	if (want("raw-text")) {
		const PLACES =
			"h1,h2,h3,h4,h5,h6,button,[role=button],[role=tab],[role=menuitem],label,th,legend,summary,[role=heading]";
		// The patterns arrive as an argument: this function is serialised into the page and cannot import.
		for (const el of document.body.querySelectorAll(PLACES)) {
			if (!visible(el)) continue;
			const t = text(el);
			if (t && t.length <= 80 && rawText.some((r) => r.test(t)))
				add("raw-text", "error", `"${t}" looks like an internal identifier`, el);
		}
	}

	// ── action-hierarchy ──────────────────────────────────────────────────────────────────────────
	// Heuristic: a visible, enabled control is a PRIMARY action when it says so: `data-variant|
	// data-kind|data-intent|data-emphasis|data-priority="primary"`, or a class token `primary`,
	// `cta`, `btn-primary`, `is-primary`..., or it is a `type=submit` button with none of those
	// attributes. More than one primary in the same GROUP is the error: the nearest `form`,
	// `[role=group|toolbar|dialog]`, `dialog`, `.actions`, `.button-group`, `.btn-group`, `footer`,
	// `nav`, `section`, `article` or `header` ancestor, else the parent.
	if (want("action-hierarchy")) {
		const CTRL = "button,[role=button],a[class],input[type=submit],input[type=button]";
		const GROUP =
			"form,[role=group],[role=toolbar],dialog,[role=dialog],.actions,.button-group,.btn-group,footer,nav,section,article,header";
		const marked = (el: El) =>
			["data-variant", "data-kind", "data-intent", "data-emphasis", "data-priority"].some(
				(a) => (el.getAttribute(a) || "").toLowerCase() === "primary"
			) ||
			[...el.classList].some(
				(c) => /(^|[-_])(primary|cta)$/i.test(c) || /^(primary|cta)([-_]|$)/i.test(c)
			);
		const isPrimary = (el: El) =>
			marked(el) ||
			(el.matches("button[type=submit],input[type=submit]") &&
				!el.closest(".secondary,[data-variant=secondary]") &&
				!el.hasAttribute("data-variant") &&
				!el.hasAttribute("data-kind"));
		const groups = new Map<El, El[]>();
		for (const el of document.body.querySelectorAll(CTRL)) {
			if (
				!visible(el) ||
				(el as HTMLButtonElement).disabled ||
				el.getAttribute("aria-disabled") === "true"
			)
				continue;
			if (!isPrimary(el)) continue;
			const g = el.parentElement
				? (el.parentElement.closest(GROUP) ?? el.parentElement)
				: document.body;
			groups.set(g, [...(groups.get(g) ?? []), el]);
		}
		for (const [g, els] of groups)
			if (els.length > 1) {
				const names = els
					.map(
						(e) =>
							`"${text(e) || e.getAttribute("aria-label") || (e as HTMLInputElement).value || sel(e)}"`
					)
					.join(", ");
				add(
					"action-hierarchy",
					"error",
					`${els.length} primary actions in one group (${sel(g)}): ${names}`,
					els[1]
				);
			}
	}

	// ── stretched-card (#1003 R1) ─────────────────────────────────────────────────────────────────
	// Heuristic: in a row of a grid or flex container (items sharing a top), a PAINTED item at least
	// `stretchMinPx` tall whose content (the lowest text or media inside it) fills less than
	// `stretchFill` of its inner height, beside an item that is full (>= 60%): the neighbour set the
	// height, and the card is a box of wallpaper. Empty cards are another problem and are skipped, and
	// so is the frame of the page, which runs its height on purpose: a navigation or side landmark
	// (a rail, a section panel) and a column at most a third as wide as the full neighbour.
	if (want("stretched-card")) {
		const visSet = new Set(vis);
		const filled = (el: El) => {
			const r = el.getBoundingClientRect();
			const cs = getComputedStyle(el);
			const top = r.top + px(cs.borderTopWidth) + px(cs.paddingTop);
			const inner =
				r.height -
				px(cs.borderTopWidth) -
				px(cs.borderBottomWidth) -
				px(cs.paddingTop) -
				px(cs.paddingBottom);
			const leaves = [...el.querySelectorAll("*")].filter(
				(d) =>
					visSet.has(d) && (ownText(d) !== "" || (isMedia(d) && d.tagName.toUpperCase() !== "HR"))
			);
			if (!leaves.length || inner <= 0) return null;
			const bottom = Math.max(...leaves.map((d) => d.getBoundingClientRect().bottom));
			return { fill: Math.max(0, (bottom - top) / inner), height: r.height };
		};
		const parents = new Set(vis.map((e) => e.parentElement).filter((p): p is HTMLElement => !!p));
		for (const p of parents) {
			if (!/grid|flex/.test(getComputedStyle(p).display)) continue;
			const rows = new Map<number, El[]>();
			for (const k of p.children) {
				if (!visSet.has(k) || ["absolute", "fixed"].includes(getComputedStyle(k).position))
					continue;
				const key = Math.round(k.getBoundingClientRect().top);
				rows.set(key, [...(rows.get(key) ?? []), k]);
			}
			for (const row of rows.values()) {
				if (row.length < 2) continue;
				const info = row.map((k) => ({
					k,
					m: filled(k),
					card: paints(k) || getComputedStyle(k).boxShadow !== "none",
				}));
				for (const a of info) {
					if (!a.m || !a.card || a.m.height < o.stretchMinPx || a.m.fill >= o.stretchFill) continue;
					if (a.k.matches("nav, aside, [role=navigation], [role=complementary]")) continue;
					const width = a.k.getBoundingClientRect().width;
					const full = info.find(
						(b) =>
							b !== a && b.m && b.m.fill >= 0.6 && width * 3 > b.k.getBoundingClientRect().width
					);
					if (full)
						add(
							"stretched-card",
							"error",
							`${sel(a.k)} is ${num(a.m.height)}px tall and its content fills ${num(a.m.fill * 100)}% of it: ${sel(full.k)} beside it sets the height`,
							a.k
						);
				}
			}
		}
	}

	// A number as a person reads it: a count, an amount with or without a currency, a percentage.
	const NUMBER = /^[+\-−]?\s*(?:R\$|US\$|[$€£¥])?\s*\d[\d.,' ]*\s*(?:%|[kKmMbB]|[$€£¥])?$/;
	const digits = (s: string) => (s.match(/\d/g) ?? []).length;

	// ── lonely-kpi (#1003 R4) ─────────────────────────────────────────────────────────────────────
	// Heuristic: a number of at least `kpiMinFontPx` that is alone with ONE label in its tile: the
	// closest ancestor (up to three levels) with two texts holds exactly these, the label has no
	// digit (no delta, period or target) and the tile has no media (sparkline, bar) and no control.
	// The tile must be painted (a card) or have a sibling tile that is also bare, so a lone big
	// number inside a hero or a price is left alone.
	if (want("lonely-kpi")) {
		const tiles = new Map<El, El>();
		for (const leaf of textLeaves) {
			const t = ownText(leaf);
			if (
				!NUMBER.test(t) ||
				digits(t) === 0 ||
				parseFloat(getComputedStyle(leaf).fontSize) < o.kpiMinFontPx
			)
				continue;
			let tile: El | null = leaf.parentElement;
			for (let i = 0; i < 3 && tile && leavesIn(tile).length < 2; i++) tile = tile.parentElement;
			if (!tile || tile === document.body || leavesIn(tile).length !== 2) continue;
			const other = leavesIn(tile).find((l) => l !== leaf);
			if (!other || other.contains(leaf) || leaf.contains(other)) continue;
			const label = ownText(other);
			if (digits(label) > 0 || label.length > 40) continue;
			if (
				tile.querySelector(
					"svg,canvas,img,picture,progress,meter,button,a[href],input,select,textarea,[role=progressbar],[role=img]"
				)
			)
				continue;
			tiles.set(tile, leaf);
		}
		for (const [tile, leaf] of tiles) {
			const strip = [...(tile.parentElement?.children ?? [])].some(
				(s) => s !== tile && tiles.has(s)
			);
			if (paints(tile) || strip)
				add(
					"lonely-kpi",
					"warn",
					`"${ownText(leaf)}" has no period, delta, target or trend beside it`,
					tile
				);
		}
	}

	// ── repeated-empty (#1003 R5) ─────────────────────────────────────────────────────────────────
	// Heuristic: in a grid, flex row or list, two or more children are empty states: a child with at
	// most four texts that holds an element marked empty (a class token, `data-empty`,
	// `data-state="empty"`) or a short text that says there is nothing ("No ...", "Nenhum ...",
	// "Ninguém ...", "Sem ..."). One empty state that fills a whole painted grid card (>= 120px) among
	// other children is the same finding: they are one line, "Nothing pending in A, B and C". The label of a
	// control ("No literal 100vh" on a button) names an action or an item, never an empty state.
	if (want("repeated-empty")) {
		const EMPTY_TEXT = /^(no |none\b|nobody|nothing|empty\b|nenhum|ningu[eé]m|nada\b|sem )/i;
		const marker = (el: El) =>
			[...el.classList].some((c) => /(^|[-_])empty($|[-_])/i.test(c)) ||
			el.hasAttribute("data-empty") ||
			el.getAttribute("data-state") === "empty" ||
			(ownText(el).length <= 60 &&
				EMPTY_TEXT.test(ownText(el)) &&
				!el.closest("button,a[href],[role=button],[role=tab],[role=option],[role=menuitem]"));
		const isEmptyTile = (k: El) => {
			if (leavesIn(k).length > 4) return false;
			return marker(k) || [...k.querySelectorAll("*")].some((d) => vis.includes(d) && marker(d));
		};
		const parents = new Set(vis.map((e) => e.parentElement).filter((p): p is HTMLElement => !!p));
		for (const p of parents) {
			const cs = getComputedStyle(p);
			if (!(/grid|flex/.test(cs.display) || /^(UL|OL)$/.test(p.tagName))) continue;
			const kids = [...p.children].filter((k) => vis.includes(k));
			if (kids.length < 2) continue;
			const empties = kids.filter(isEmptyTile);
			if (empties.length >= 2)
				add(
					"repeated-empty",
					"warn",
					`${empties.length} of the ${kids.length} items in ${sel(p)} are empty states`,
					empties[1]
				);
			else if (
				empties.length === 1 &&
				/grid/.test(cs.display) &&
				paints(empties[0]) &&
				empties[0].getBoundingClientRect().height >= 120
			)
				add("repeated-empty", "warn", `an empty state fills a whole card of ${sel(p)}`, empties[0]);
		}
	}

	// ── label-measure (#1003 R7) ──────────────────────────────────────────────────────────────────
	// Heuristic: the texts of a label, legend or step (an element called `label`/`step`) that wrap
	// into a column narrower than `labelMinCh` ch (a ch is 0.55em) over two lines or more and three
	// words or more, that take more than `labelMaxLines` lines, or that are cut by the edge of the
	// screen or of their own box (without an ellipsis). A narrow box around a short word is fine. A
	// paragraph or code block inside a step (the body of the step, not its title) is running text.
	if (want("label-measure")) {
		const seen = new Set<El>();
		for (const cand of document.body.querySelectorAll(
			"label,legend,[class*=step],[class*=label]"
		)) {
			if (!visible(cand)) continue;
			for (const el of [cand, ...cand.querySelectorAll("*")]) {
				if (seen.has(el) || !textLeaves.includes(el)) continue;
				const body = el.closest("p,pre,blockquote");
				if (body && body !== cand && cand.contains(body)) continue;
				seen.add(el);
				const rects = seenRects(el);
				if (!rects.length) continue;
				const tops = rects.map((r) => r.top).sort((a, b) => a - b);
				const fs = px(getComputedStyle(el).fontSize);
				let lines = 1;
				for (let i = 1; i < tops.length; i++) if (tops[i] - tops[i - 1] > fs * 0.5) lines++;
				const words = ownText(el).split(" ").length;
				let blk: El | null = el;
				while (blk && getComputedStyle(blk).display.startsWith("inline")) blk = blk.parentElement;
				const bs = blk ? getComputedStyle(blk) : null;
				const avail = blk && bs ? blk.clientWidth - px(bs.paddingLeft) - px(bs.paddingRight) : vw;
				const ch = avail / (fs * 0.55);
				const cs = getComputedStyle(el);
				// What a horizontal scroll strip shows is its box: a label past it is reached by scrolling, not cut.
				const [left, right] = scrolled(
					el,
					Math.min(...rects.map((r) => r.left)),
					Math.max(...rects.map((r) => r.right))
				);
				const cut =
					left < -1 ||
					right > vw + 1 ||
					(cs.overflowX !== "visible" &&
						cs.textOverflow !== "ellipsis" &&
						el.scrollWidth > el.clientWidth + 1);
				let why = "";
				if (cut) why = "is cut by an edge";
				else if (lines > o.labelMaxLines) why = `takes ${lines} lines (at most ${o.labelMaxLines})`;
				else if (lines >= 2 && words >= 3 && ch < o.labelMinCh)
					why = `wraps into a column of ${num(ch)} characters (at least ${o.labelMinCh})`;
				if (why) add("label-measure", "error", `"${ownText(el).slice(0, 40)}" ${why}`, el);
			}
		}
	}

	// ── control-wrap ──────────────────────────────────────────────────────────────────────────────
	// Heuristic: the controls of one row (the links or buttons that are children of a nav, tablist,
	// toolbar, menubar, radiogroup or `[role=group]`, laid out side by side) are read as one line each.
	// A control whose label breaks into two lines or more while its siblings stay on one ran out of
	// room: the row needs to collapse (a menu, an overflow, a scroller), not squeeze the label.
	if (want("control-wrap")) {
		const ROW = "nav,[role=tablist],[role=toolbar],[role=menubar],[role=radiogroup],[role=group]";
		const CTRL = "a[href],button,[role=tab],[role=menuitem],[role=radio],[role=button]";
		const lineCount = (el: El) => {
			const tops = seenRects(el).map((r) => r.top);
			tops.sort((a, b) => a - b);
			const fs = px(getComputedStyle(el).fontSize);
			let n = tops.length ? 1 : 0;
			for (let i = 1; i < tops.length; i++) if (tops[i] - tops[i - 1] > fs * 0.5) n++;
			return n;
		};
		for (const row of document.body.querySelectorAll(ROW)) {
			if (!visible(row)) continue;
			const items = [...row.querySelectorAll(CTRL)].filter(
				(c) => visible(c) && c.closest(ROW) === row && text(c) !== ""
			);
			if (items.length < 3) continue;
			// Side by side: the items share one band of height (a vertical list is not a row).
			const rects = items.map((c) => c.getBoundingClientRect());
			const band = Math.min(...rects.map((r) => r.bottom)) - Math.max(...rects.map((r) => r.top));
			if (band <= 0) continue;
			const lines = items.map(lineCount);
			const single = lines.filter((n) => n === 1).length;
			const wrapped = items.filter((_, i) => lines[i] > 1);
			if (!wrapped.length || single === 0) continue;
			const first = wrapped[0];
			add(
				"control-wrap",
				"error",
				`"${text(first).slice(0, 40)}" in ${sel(row)} breaks into ${lines[items.indexOf(first)]} lines while ${single} of ${items.length} controls fit on one`,
				first
			);
		}
	}

	// ── glued-panel ───────────────────────────────────────────────────────────────────────────────
	// Heuristic: a tab list and the panel it controls are two groups; when the first thing the panel
	// paints (a box with a fill or a border, or a line of text) starts less than `panelGapPx` below the
	// list, the two read as one block (proximity groups what is close). Only a panel BELOW its list is
	// judged: a vertical tab list beside its panel is a different layout.
	if (want("glued-panel")) {
		const painted = (el: El) => {
			const cs = getComputedStyle(el);
			const fill =
				cs.backgroundColor !== "rgba(0, 0, 0, 0)" && cs.backgroundColor !== "transparent";
			const edge = ["Top", "Left"].some(
				(s) =>
					px(cs.getPropertyValue(`border-${s.toLowerCase()}-width`)) > 0 &&
					cs.getPropertyValue(`border-${s.toLowerCase()}-style`) !== "none"
			);
			return fill || edge || ownText(el) !== "" || cs.boxShadow !== "none";
		};
		for (const list of document.body.querySelectorAll("[role=tablist]")) {
			if (!visible(list) || list.getAttribute("aria-orientation") === "vertical") continue;
			const lr = list.getBoundingClientRect();
			const ids = [...list.querySelectorAll("[role=tab][aria-selected=true]")]
				.map((t) => t.getAttribute("aria-controls"))
				.filter((id): id is string => !!id);
			const panels = ids.length
				? ids.map((id) => document.getElementById(id)).filter((p): p is HTMLElement => !!p)
				: [list.parentElement?.querySelector(":scope > [role=tabpanel]")].filter(
						(p): p is HTMLElement => !!p
					);
			for (const panel of panels) {
				if (!visible(panel)) continue;
				const first = [panel, ...panel.querySelectorAll("*")]
					.filter((el) => visible(el) && painted(el))
					.map((el) => el.getBoundingClientRect())
					.filter((r) => r.left < lr.right && r.right > lr.left)
					.sort((a, b) => a.top - b.top)[0];
				if (!first) continue;
				const gap = first.top - lr.bottom;
				if (gap >= -1 && gap < o.panelGapPx)
					add(
						"glued-panel",
						"error",
						`the panel of ${sel(list)} starts ${num(Math.max(0, gap))}px below its tabs (at least ${o.panelGapPx}px)`,
						panel
					);
			}
		}
	}

	// ── optical-center ────────────────────────────────────────────────────────────────────────────
	// A one-line label of a control (button, tab, option, menu item, link styled as a button) has its
	// capitals centered in the control: the middle of the cap height, measured from the baseline the font
	// sets, within `opticalMaxPx` of the box's middle. The baseline comes from the text's own line box and
	// the font's ascent (the canvas measures the same face, overrides included), so the check holds for any
	// font: a face with a tall ascent rides high unless the line box is trimmed to the caps.
	if (want("optical-center")) {
		const ctx = document.createElement("canvas").getContext("2d");
		const CTRL =
			"button,[role=button],[role=tab],[role=option],[role=menuitem],[role=menuitemradio],[role=menuitemcheckbox],a.ca-btn";
		for (const c of ctx ? document.body.querySelectorAll(CTRL) : []) {
			if (!ctx || !visible(c)) continue;
			const r = c.getBoundingClientRect();
			if (r.height < 16 || r.height > 64) continue;
			const leaves = [...c.querySelectorAll("*"), c].filter(
				(el) => textLeaves.includes(el) && !el.closest(".ca-sr-only")
			);
			if (leaves.length !== 1) continue;
			const node = [...leaves[0].childNodes].find((n) => n.nodeType === 3 && n.nodeValue?.trim());
			if (!node) continue;
			const range = document.createRange();
			range.selectNodeContents(node);
			const lines = [...range.getClientRects()].filter((x) => x.width > 0);
			if (lines.length !== 1) continue;
			// An icon or image above or below the label (a bottom-bar tab, a tile) makes the pair the unit to centre:
			// the box from the top of the upper part to the bottom of the lower one, within `opticalMaxPx` of the middle.
			const line = lines[0];
			const stack = [...c.querySelectorAll("svg,img,canvas,picture")]
				.map((m) => m.getBoundingClientRect())
				.filter((b) => b.height > 0 && (b.bottom <= line.top + 0.5 || b.top >= line.bottom - 0.5));
			if (stack.length) {
				const top = Math.min(line.top, ...stack.map((b) => b.top));
				const bottom = Math.max(line.bottom, ...stack.map((b) => b.bottom));
				const off = (top + bottom) / 2 - (r.top + r.height / 2);
				if (Math.abs(off) > o.opticalMaxPx)
					add(
						"optical-center",
						"error",
						`"${ownText(leaves[0]).slice(0, 30)}" and its icon sit ${Math.abs(off).toFixed(1)}px ${off < 0 ? "above" : "below"} the middle of their control (at most ${o.opticalMaxPx}px)`,
						c
					);
				continue;
			}
			const cs = getComputedStyle(leaves[0]);
			ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
			const m = ctx.measureText("H");
			if (!m.actualBoundingBoxAscent) continue;
			const baseline = lines[0].top + m.fontBoundingBoxAscent;
			const off = baseline - m.actualBoundingBoxAscent / 2 - (r.top + r.height / 2);
			if (Math.abs(off) > o.opticalMaxPx)
				add(
					"optical-center",
					"error",
					`"${ownText(leaves[0]).slice(0, 30)}" sits ${Math.abs(off).toFixed(1)}px ${off < 0 ? "above" : "below"} the middle of its control (at most ${o.opticalMaxPx}px)`,
					c
				);
		}
	}

	// ── long-connector (#1003 R8) ─────────────────────────────────────────────────────────────────
	// Heuristic: a horizontal connector (an empty element called `connector`, `stepper__line`,
	// `step-line` or marked `data-connector`) longer than `connectorMaxRatio` times the average text
	// of its row, or taking more than `connectorMaxShare` of the row: the line becomes the dominant
	// element in place of what it connects.
	if (want("long-connector")) {
		for (const c of document.body.querySelectorAll(
			"[class*=connector],[class*=stepper__line],[class*=step-line],[data-connector]"
		)) {
			const r = c.getBoundingClientRect();
			const cs = getComputedStyle(c);
			if (cs.display === "none" || r.width <= 0 || r.height <= 0 || r.height > r.width || text(c))
				continue;
			const row = c.parentElement;
			if (!row) continue;
			const widths = leavesIn(row)
				.filter((l) => !c.contains(l))
				.map((l) => {
					const range = document.createRange();
					range.selectNodeContents(l);
					return range.getBoundingClientRect().width;
				});
			if (!widths.length) continue;
			const avg = widths.reduce((a, b) => a + b, 0) / widths.length;
			const share = r.width / row.getBoundingClientRect().width;
			if (r.width > o.connectorMaxRatio * avg || share > o.connectorMaxShare)
				add(
					"long-connector",
					"error",
					`a connector of ${num(r.width)}px is ${(r.width / avg).toFixed(1)}x the average label (${num(avg)}px) and ${num(share * 100)}% of its row`,
					c
				);
		}
	}

	// ── row-alignment (#1003 R9) ──────────────────────────────────────────────────────────────────
	// Heuristic: a list is a parent with at least `rowMinRows` children of one kind (tag and class)
	// stacked in one column (same left, each below the last). In each row the first two texts are the title and the description.
	// Error when, with the same element class in every row, the description sits below the title in
	// some rows and beside it in others, or starts at a different left in rows where it sits below.
	if (want("row-alignment")) {
		const visSet = new Set(vis);
		const parents = new Set(vis.map((e) => e.parentElement).filter((p): p is HTMLElement => !!p));
		for (const p of parents) {
			const kids = [...p.children].filter((k) => visSet.has(k));
			if (kids.length < o.rowMinRows) continue;
			// Rows of one list are the same kind of element: `li`s, or `div.row`s.
			const kind = (k: El) => `${k.tagName}.${k.className}`;
			if (kids.some((k) => kind(k) !== kind(kids[0]))) continue;
			const rects = kids.map((k) => k.getBoundingClientRect());
			const stacked = rects.every(
				(r, i) =>
					Math.abs(r.left - rects[0].left) <= o.alignTolerancePx &&
					(i === 0 || r.top >= rects[i - 1].bottom - 1)
			);
			if (!stacked) continue;
			const rows = kids.flatMap((k) => {
				const ls = leavesIn(k);
				const a = ls[0];
				const b = ls.find((l) => l !== a && !l.contains(a) && !a?.contains(l));
				if (!a || !b) return [];
				const ra = a.getBoundingClientRect();
				const rb = b.getBoundingClientRect();
				const where =
					rb.top >= ra.bottom - 2 ? "below" : rb.left >= ra.right - 2 ? "beside" : "over";
				return [{ b, left: rb.left, where, cls: b.className }];
			});
			if (rows.length < o.rowMinRows || new Set(rows.map((r) => r.cls)).size !== 1) continue;
			const places = new Set(rows.map((r) => r.where));
			const below = rows.filter((r) => r.where === "below");
			const lefts = below.map((r) => r.left);
			const beside = rows.find((r) => r.where === "beside");
			const farthest = below.find((r) => r.left === Math.max(...lefts));
			if (beside && places.has("below"))
				add(
					"row-alignment",
					"error",
					`in ${sel(p)} the description sits below the title in ${below.length} rows and beside it in ${rows.length - below.length}`,
					beside.b
				);
			else if (
				farthest &&
				lefts.length >= 2 &&
				Math.max(...lefts) - Math.min(...lefts) > o.alignTolerancePx
			)
				add(
					"row-alignment",
					"error",
					`in ${sel(p)} the description starts at x=${num(Math.min(...lefts))} in one row and x=${num(Math.max(...lefts))} in another`,
					farthest.b
				);
		}
	}

	// ── proportional-digits (#1003 R14) ───────────────────────────────────────────────────────────
	// Heuristic: a text that is only a number (a count, an amount, a percentage) of two digits or more,
	// outside a control, in a font with proportional digits (`font-variant-numeric` without
	// `tabular-nums`, no `tnum`): a column of them dances. One finding per element class.
	if (want("proportional-digits")) {
		const kinds = new Map<string, El[]>();
		for (const el of textLeaves) {
			const t = ownText(el);
			if (
				!NUMBER.test(t) ||
				digits(t) < 2 ||
				el.closest("a,button,[role=button],[role=tab],input,nav")
			)
				continue;
			const cs = getComputedStyle(el);
			if (cs.fontVariantNumeric.includes("tabular-nums") || /tnum/.test(cs.fontFeatureSettings))
				continue;
			const key = `${el.tagName.toLowerCase()}.${[...el.classList].join(".")}`;
			kinds.set(key, [...(kinds.get(key) ?? []), el]);
		}
		for (const [key, els] of kinds)
			add(
				"proportional-digits",
				"warn",
				`${els.length} number${els.length > 1 ? "s" : ""} (${key}, e.g. "${ownText(els[0])}") without font-variant-numeric: tabular-nums`,
				els[0]
			);
	}

	// ── truncated-with-room (#1085) ───────────────────────────────────────────────────────────────
	// Heuristic: a text cut with an ellipsis (or the value of a text field that does not fit) while
	// the row has at least `truncRoomPx` free to its right: up to the next sibling on the same line,
	// or up to the inside of the parent. Cut because the line is full is fine.
	if (want("truncated-with-room")) {
		const FIELD = /^(text|search|email|url|tel|number)$/;
		for (const el of vis) {
			const cs = getComputedStyle(el);
			const isField =
				(el.tagName === "INPUT" && FIELD.test((el as HTMLInputElement).type)) ||
				el.tagName === "TEXTAREA";
			const cut =
				(isField && el.scrollWidth > el.clientWidth + 1) ||
				(ownText(el) !== "" &&
					cs.textOverflow === "ellipsis" &&
					cs.overflowX !== "visible" &&
					el.scrollWidth > el.clientWidth + 1);
			const parent = el.parentElement;
			if (!cut || !parent) continue;
			const r = el.getBoundingClientRect();
			const pr = parent.getBoundingClientRect();
			const ps = getComputedStyle(parent);
			let edge = pr.right - px(ps.borderRightWidth) - px(ps.paddingRight);
			for (const s of parent.children) {
				if (s === el || !vis.includes(s)) continue;
				const sr = s.getBoundingClientRect();
				if (sr.left >= r.right - 1 && sr.top < r.bottom && sr.bottom > r.top)
					edge = Math.min(edge, sr.left);
			}
			const room = edge - r.right;
			if (room >= o.truncRoomPx)
				add(
					"truncated-with-room",
					"error",
					`${isField ? "the value" : `"${ownText(el).slice(0, 30)}"`} is cut while ${num(room)}px are free beside it`,
					el
				);
		}
	}

	// ── edge-mismatch (#1085) ─────────────────────────────────────────────────────────────────────
	// Heuristic: the fields (text inputs, selects, textareas, custom select buttons) of one form, fieldset, group or dialog,
	// when there are at least `edgeMinFields` and they are all stacked (none shares a row with
	// another) must share left and right edge within `alignTolerancePx`: one column, one width.
	// A field drawn inside a painted shell (a wrapper with the border and background, as in a
	// text field with an icon or an addon) is measured by the shell: that is the edge people see.
	if (want("edge-mismatch")) {
		const FIELD =
			"input:not([type=checkbox]):not([type=radio]):not([type=hidden]):not([type=range]):not([type=submit]):not([type=button]):not([type=image]):not([type=file]),select,textarea,button[aria-haspopup=listbox],[role=combobox]";
		const shell = (f: El): El => {
			let best = f;
			for (let n = f.parentElement, d = 0; n && d < 3; n = n.parentElement, d++) {
				if (n.querySelectorAll(FIELD).length !== 1 || n.querySelector("label")) break;
				if (paints(n)) best = n;
			}
			return best;
		};
		const groups = new Map<El, El[]>();
		for (const f of document.body.querySelectorAll(FIELD)) {
			const g = f.closest("form,fieldset,[role=group],[role=search],dialog,[role=dialog]");
			if (g && visible(f)) groups.set(g, [...(groups.get(g) ?? []), f]);
		}
		for (const [g, fields] of groups) {
			if (fields.length < o.edgeMinFields) continue;
			const rects = fields.map((f) => shell(f).getBoundingClientRect());
			const rows = rects.some((a, i) =>
				rects.some((b, j) => j > i && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2)
			);
			if (rows) continue;
			const lefts = rects.map((r) => r.left);
			const rights = rects.map((r) => r.right);
			const dl = Math.max(...lefts) - Math.min(...lefts);
			const dr = Math.max(...rights) - Math.min(...rights);
			if (dl > o.alignTolerancePx || dr > o.alignTolerancePx) {
				const odd = rects.findIndex(
					(r) => r.left === Math.max(...lefts) || r.right === Math.min(...rights)
				);
				add(
					"edge-mismatch",
					"error",
					`the ${fields.length} fields of ${sel(g)} do not share an edge: lefts differ by ${num(dl)}px, rights by ${num(dr)}px`,
					fields[odd]
				);
			}
		}
	}

	// ── tight-stack (#1085) ───────────────────────────────────────────────────────────────────────
	// Heuristic: the fields (text inputs, selects, textareas, custom select buttons) of one form, fieldset, group or dialog,
	// each taken with its label (the `label` around it or the `label[for]` of it), and two of them
	// stacked (one over the other, sharing some width) with less than `stackMinPx` between: the
	// fields are glued. Fields side by side share a row and are not stacked.
	if (want("tight-stack")) {
		const FIELD =
			"input:not([type=checkbox]):not([type=radio]):not([type=hidden]):not([type=range]):not([type=submit]):not([type=button]):not([type=image]):not([type=file]),select,textarea,button[aria-haspopup=listbox],[role=combobox]";
		type Block = { el: El; top: number; bottom: number; left: number; right: number };
		const groups = new Map<El, Block[]>();
		for (const f of document.body.querySelectorAll(FIELD)) {
			const g = f.closest("form,fieldset,[role=group],[role=search],dialog,[role=dialog]");
			if (!g || !visible(f)) continue;
			const rs = [f.getBoundingClientRect()];
			const wrap = f.closest("label");
			if (wrap && visible(wrap)) rs.push(wrap.getBoundingClientRect());
			const id = (f as HTMLInputElement).id;
			if (id) {
				const lab = document.querySelector(`label[for="${CSS.escape(id)}"]`);
				if (lab && visible(lab)) rs.push(lab.getBoundingClientRect());
			}
			groups.set(g, [
				...(groups.get(g) ?? []),
				{
					el: f,
					top: Math.min(...rs.map((r) => r.top)),
					bottom: Math.max(...rs.map((r) => r.bottom)),
					left: Math.min(...rs.map((r) => r.left)),
					right: Math.max(...rs.map((r) => r.right)),
				},
			]);
		}
		for (const [g, blocks] of groups) {
			let tight: { gap: number; below: Block } | null = null;
			for (const a of blocks)
				for (const b of blocks) {
					const gap = b.top - a.bottom;
					const shares = Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0;
					if (shares && gap >= -1 && gap < o.stackMinPx && (!tight || gap < tight.gap))
						tight = { gap, below: b };
				}
			if (tight)
				add(
					"tight-stack",
					"error",
					`fields of ${sel(g)} are stacked ${num(Math.max(0, tight.gap))}px apart (at least ${o.stackMinPx}px)`,
					tight.below.el
				);
		}
	}

	// ── status-as-action (#1085) ──────────────────────────────────────────────────────────────────
	// Heuristic: a status (`role=status`, or a class token `badge`, `chip`, `pill`, `tag`, `status`
	// on something that is not itself a control) that is painted (fill or border) and at least
	// `statusActionShare` as tall as a painted, enabled button in the same region (its parent, or
	// the parent's parent when the parent holds no button) and within `statusActionNearPx` of it
	// looks like one more button: a status is smaller and quieter than the actions beside it. A
	// button farther away in the same panel is not compared with it.
	if (want("status-as-action")) {
		const CTRL = "button,[role=button],input[type=submit],input[type=button]";
		const STATUS = /(^|[-_])(badge|chip|pill|tag|status)($|[-_])/i;
		const buttons = (root: El) =>
			[...root.querySelectorAll(CTRL)].filter(
				(b) =>
					vis.includes(b) &&
					!(b as HTMLButtonElement).disabled &&
					b.getAttribute("aria-disabled") !== "true" &&
					paints(b)
			);
		for (const el of vis) {
			if (el.matches(`${CTRL},a,input,select,textarea,summary`) || el.closest("button,a")) continue;
			if (!(el.getAttribute("role") === "status" || [...el.classList].some((c) => STATUS.test(c))))
				continue;
			if (!paints(el)) continue;
			let region = el.parentElement;
			let near = region ? buttons(region) : [];
			if (!near.length && region?.parentElement && region.parentElement !== document.body) {
				region = region.parentElement;
				near = buttons(region);
			}
			const r = el.getBoundingClientRect();
			const h = r.height;
			const twin = near.find((b) => {
				const br = b.getBoundingClientRect();
				const dx = Math.max(0, br.left - r.right, r.left - br.right);
				const dy = Math.max(0, br.top - r.bottom, r.top - br.bottom);
				return Math.hypot(dx, dy) <= o.statusActionNearPx && h >= o.statusActionShare * br.height;
			});
			if (twin)
				add(
					"status-as-action",
					"error",
					`the status "${text(el).slice(0, 30)}" is ${num(h)}px tall and filled like the button "${text(twin).slice(0, 30)}" beside it`,
					el
				);
		}
	}

	// ── focus-after-tap: the controls to activate (the activation itself is the runner's) ─────────
	const taps: Tap[] = [];
	if (want("focus-after-tap")) {
		// Controls that DO something when activated; a text field has nothing to activate.
		const FOCUSABLE =
			"button,a[href],summary,[tabindex]:not([tabindex='-1']):not(input):not(select):not(textarea),[role=button],[role=tab],[role=menuitem]";
		for (const el of document.body.querySelectorAll(FOCUSABLE)) {
			if (taps.length >= o.tapMax) break;
			if (
				!visible(el) ||
				(el as HTMLButtonElement).disabled ||
				el.getAttribute("aria-disabled") === "true"
			)
				continue;
			if (el.matches("a[href]") && !/^(#|javascript:)/.test(el.getAttribute("href") || ""))
				continue; // would navigate away
			if (el.matches("input[type=submit],button[type=submit]")) continue; // would submit
			const r = el.getBoundingClientRect();
			if (r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw) continue;
			el.setAttribute("data-ca-tap", String(taps.length));
			taps.push({
				i: taps.length,
				x: r.left + r.width / 2,
				y: r.top + r.height / 2,
				selector: sel(el),
				label: text(el) || el.getAttribute("aria-label") || el.tagName.toLowerCase(),
			});
		}
	}
	return { findings: out, taps };
}

/**
 * Runs the detectors on a page and returns the findings, errors first. `target` is a Playwright
 * `Page` (anything with `evaluate` and a `keyboard`) or the `Window` this code runs in (Vitest browser
 * mode or any DOM). `opts.only` limits the run to some of {@link DETECTORS}; any threshold of
 * {@link DEFAULTS} may be given.
 *
 * `cls` reads what {@link observeShifts} recorded and gives nothing when it was never registered.
 * `focus-after-tap` focuses each control and activates it with Enter (Playwright's keyboard), or
 * with `click()` on a `Window`, so what is judged is what the page does on activation, identically
 * on every engine; a pointer press would not be: Safari and WebKit blur the active element on one
 * and never focus a `button` or an `a`.
 */
export async function detect(
	target: Window | PlaywrightPageLike,
	opts: DetectOptions = {}
): Promise<Finding[]> {
	const { only: asked, ...thresholds } = opts;
	const only = askedDetectors(asked, DETECTORS);
	const o = { ...DEFAULTS, ...thresholds };
	const want = (name: DetectorName) => !only || only.includes(name);
	const page = pageOf(target);
	const run = runnerFor(page);

	await run(() => window.scrollTo(0, 0));
	const { findings, taps } = await run(inPage, [only, o, RAW_TEXT] as [
		readonly string[] | null,
		DetectorThresholds,
		readonly RegExp[],
	]);
	const out = [...(want("sideways-scroll") ? await run(sidewaysInPage) : []), ...findings];

	if (want("cls")) {
		const s = await run(() => {
			// Set by `observeShifts`, which runs in the page: the log is not a typed global.
			const w = window as unknown as { __caShifts?: ShiftLog };
			return w.__caShifts ?? null;
		});
		if (s && s.total >= o.clsWarn) {
			const worst = [...s.entries].sort((a, b) => b.value - a.value)[0];
			out.push({
				detector: "cls",
				severity: s.total >= o.clsError ? "error" : "warn",
				message: `layout shifted ${s.total.toFixed(3)} (limit ${o.clsError}); the biggest shift came from ${worst?.selector ?? "an element the browser did not name"}`,
				...(worst?.rect ? { rect: worst.rect } : {}),
				...(worst?.selector ? { selector: worst.selector } : {}),
			});
		}
	}

	if (want("focus-after-tap")) {
		// The rule (#1229): the control that was activated must not lose focus to the page body.
		// Focus moving INTO what the activation opened (a dialog, a field) is fine, and so is a
		// control the activation removed.
		for (const t of taps) {
			await run((i: number) => {
				(document.querySelector(`[data-ca-tap="${i}"]`) as HTMLElement | null)?.focus();
			}, t.i);
			if (page) await page.keyboard.press("Enter");
			else await run(() => (document.activeElement as HTMLElement | null)?.click());
			const after = await run((i: number) => {
				const a = document.activeElement;
				return {
					body: !a || a === document.body || a === document.documentElement,
					gone: !document.querySelector(`[data-ca-tap="${i}"]`),
				};
			}, t.i);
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
	}

	return bySeverity(out);
}
