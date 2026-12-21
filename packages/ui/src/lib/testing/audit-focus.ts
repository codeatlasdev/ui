/**
 * The focus detectors of the release audit (#1071): `focus-offscreen` and `focus-indicator` along the Tab order.
 * {@link collectFocusStops} measures in the page (Playwright serialises its helpers); {@link focusFindings}
 * decides on the measured stops, so it is tested without a browser.
 */

import { installSelector } from "./detectors/selector.js";
import { type FocusIndicator, showsFocus } from "./focus-paint.js";
import type { DetectorFinding } from "./release-audit.js";

export type { FocusIndicator };

/** One stop of the Tab order, as measured by {@link collectFocusStops}. */
export interface FocusStop extends FocusIndicator {
	selector: string;
	label?: string;
	href?: string;
	rect: { x: number; y: number; width: number; height: number };
	/**
	 * The wrapper that draws the control's focus, when it has one: a field's box (`data-ca-field-ring`) or a
	 * `data-ca-ring` group. The control itself then paints nothing on purpose (#1860).
	 */
	ring?: FocusIndicator;
}

/** The wrappers that draw a control's focus for it: a field's box and a `data-ca-ring` group. */
const RING_HOSTS = "[data-ca-field-ring], [data-ca-ring]";

const SKIP_LABEL = /skip|pular|saltar|ir para|ver al contenido|aller au contenu/i;

/** The "skip to content" link: an in-page anchor, first in the Tab order or named like one. */
function isSkipLink(s: FocusStop, index: number): boolean {
	return Boolean(s.href?.startsWith("#")) && (index === 0 || SKIP_LABEL.test(s.label ?? ""));
}

/**
 * Tab must land on something you can see, with a visible indicator. A skip link parked off screen until
 * focus is not a finding (it is how the pattern is built); any other stop outside the viewport is, and so is
 * an on-screen stop with neither an outline nor a box-shadow ring, on itself or on the wrapper that draws it.
 */
export function focusFindings(input: {
	viewport: { width: number; height: number };
	stops: readonly FocusStop[];
}): DetectorFinding[] {
	const { width, height } = input.viewport;
	return input.stops.flatMap((s, i): DetectorFinding[] => {
		const { x, y, width: w, height: h } = s.rect;
		const off = x + w <= 0 || y + h <= 0 || x >= width || y >= height;
		const problem = off
			? !isSkipLink(s, i) && `lands outside the viewport at ${Math.round(x)},${Math.round(y)}`
			: !showsFocus(s) && !(s.ring && showsFocus(s.ring)) && "shows no outline and no ring";
		if (!problem) return [];
		const rule = off ? "focus-offscreen" : "focus-indicator";
		return [
			{ rule, severity: "serious", selector: s.selector, message: `Tab ${i + 1} ${problem}` },
		];
	});
}

/** What {@link collectFocusStops} needs of a Playwright `Page`. */
export interface FocusPageLike {
	// oxlint-disable-next-line typescript/no-explicit-any -- structural match for Playwright's generic evaluate
	evaluate: (fn: any, arg?: any) => Promise<any>;
	keyboard: { press: (key: string) => Promise<void> };
}

/**
 * Reads the focused element once it is still (1 s at most): its rect, the scroll position and the time of every
 * finite transition on it and on its ring host equal across two frames. Read at once, WebKit has not yet scrolled
 * the new focus into view (#1864) and a field's ring is still fading in (#1860). Self-contained (Playwright
 * serialises it). `null` when focus is on the page itself.
 */
async function readFocus(hosts: string): Promise<FocusStop | null> {
	const el = document.activeElement;
	if (!el || el === document.body || el === document.documentElement) return null;
	const wrap = el.parentElement?.closest(hosts);
	let rect!: FocusStop["rect"]; // the loop runs at least once: `same` starts below 2
	for (
		let last = "", same = 0, end = performance.now() + 1000;
		same < 2 && performance.now() < end;
	) {
		// A hidden page gets no frames: the timeout keeps the loop moving.
		await new Promise((go) => {
			requestAnimationFrame(go);
			setTimeout(go, 100);
		});
		const { x, y, width, height } = el.getBoundingClientRect();
		rect = { x, y, width, height };
		const now = JSON.stringify([
			rect,
			scrollX,
			scrollY,
			...[el, wrap]
				.flatMap((e) => e?.getAnimations() ?? [])
				.filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
				.map((a) => a.currentTime),
		]);
		same = now === last ? same + 1 : 0;
		last = now;
	}
	// The page's one selector, installed by `collectFocusStops` first (detectors/selector.ts, #1757).
	const sel = (window as unknown as { __caSel: (e: Element) => string }).__caSel;
	const paint = (e: Element) => {
		const cs = getComputedStyle(e);
		return {
			outlineWidth: Number.parseFloat(cs.outlineWidth) || 0,
			outlineStyle: cs.outlineStyle,
			boxShadow: cs.boxShadow,
		};
	};
	return {
		selector: sel(el),
		label: (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 60),
		href: el.getAttribute("href") ?? undefined,
		rect,
		...paint(el),
		...(wrap ? { ring: paint(wrap) } : {}),
	};
}

/** Presses Tab up to `max` times and returns the stops until focus leaves the page or comes round. */
export async function collectFocusStops(page: FocusPageLike, max = 40): Promise<FocusStop[]> {
	await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
	await page.evaluate(installSelector);
	const stops: FocusStop[] = [];
	for (let i = 0; i < max; i++) {
		await page.keyboard.press("Tab");
		const s: FocusStop | null = await page.evaluate(readFocus, RING_HOSTS);
		if (!s || (stops.length && s.selector === stops[0].selector)) break;
		stops.push(s);
	}
	return stops;
}
