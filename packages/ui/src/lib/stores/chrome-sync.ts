// ─── chromeSync: browser chrome color follows what is actually painted ──────
// `<meta name="theme-color">` (Chrome/Samsung on Android, Safari ≤ 18, installed
// PWAs) colors the status bar. The init script sets it from the preset before
// first paint; once the app runs this keeps it equal to the opaque color under
// the top edge: an opaque MobileHeader, a theme island ([data-theme-scope]),
// or the page itself. Safari 26 ignores theme-color and samples the same edge
// elements directly, so both paths end up showing the same color. A page that set its own
// theme-color (`<Seo themeColor>`) keeps it: `writeThemeColor` decides.

import { writeThemeColor } from "../theme/page-theme-color.js";

let canvas: CanvasRenderingContext2D | null = null;
const hexCache = new Map<string, string>();

/** Any CSS color (oklch, color-mix results, rgb), with `over` on top of it → `#rrggbb`, via a 1px canvas. */
function toHex(color: string, over = ""): string {
	const key = color + over;
	const hit = hexCache.get(key);
	if (hit) return hit;
	canvas ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true });
	if (!canvas) return color;
	canvas.clearRect(0, 0, 1, 1);
	for (const fill of over ? [color, over] : [color]) {
		canvas.fillStyle = fill;
		canvas.fillRect(0, 0, 1, 1);
	}
	const [r, g, b] = canvas.getImageData(0, 0, 1, 1).data;
	const hex = `#${[r, g, b].map((n) => n.toString(16).padStart(2, "0")).join("")}`;
	hexCache.set(key, hex);
	return hex;
}

/** What only passes under the top edge: a control scrolling by, a menu or a list open over the page. */
const PASSING = "a,button,input,[role=button],[popover]";

/** Fully opaque background of the bar, the island or the page under `el`; html's color otherwise. */
function opaqueBackground(el: Element | null): string {
	let found = "";
	for (let n = el; n && n !== document.documentElement; n = n.parentElement) {
		const bg = getComputedStyle(n).backgroundColor;
		if (n.matches(PASSING)) found = "";
		else if (!found && bg && bg !== "transparent" && !isTranslucent(bg)) found = bg;
	}
	return found || getComputedStyle(document.documentElement).backgroundColor;
}

function isTranslucent(color: string): boolean {
	const m = color.match(/\/\s*([\d.]+%?)\s*\)$/) ?? color.match(/^rgba\([^)]*,\s*([\d.]+)\)$/);
	if (!m) return false;
	const a = m[1].endsWith("%") ? Number.parseFloat(m[1]) / 100 : Number.parseFloat(m[1]);
	return a < 0.99;
}

let teardown: (() => void) | undefined;
let frame = 0;
let fallback: ReturnType<typeof setTimeout> | undefined;

function sync() {
	cancelAnimationFrame(frame);
	clearTimeout(fallback);
	frame = 0;
	fallback = undefined;
	const top = document.elementFromPoint(window.innerWidth / 2, 1);
	const html = document.documentElement;
	// Over a layer's box is its scrim, and the page under it: the element there is the layer all the same.
	const dimmed = top instanceof HTMLDialogElement && top.getBoundingClientRect().top > 1;
	const color = dimmed
		? toHex(opaqueBackground(null), getComputedStyle(top, "::backdrop").backgroundColor)
		: toHex(opaqueBackground(top));
	writeThemeColor(color, html.classList.contains("dark"));
}

/**
 * Re-sample on the next frame (coalesced). Browsers pause rAF for pages they treat as hidden
 * (background tabs, WebKit with several pages open), so a timeout runs it too; whichever
 * fires first wins. Without it one paused frame would block every later sync.
 */
export function scheduleChromeSync(): void {
	if (!teardown || frame || fallback) return;
	frame = requestAnimationFrame(sync);
	fallback = setTimeout(sync, 100);
}

/**
 * Start following the page. Started by `colorScheme.init()`; safe to call again.
 * Returns a cleanup function.
 */
export function startChromeSync(): () => void {
	if (teardown || typeof document === "undefined") return teardown ?? (() => {});
	const observer = new MutationObserver(scheduleChromeSync);
	observer.observe(document.documentElement, {
		attributes: true,
		attributeFilter: ["class", "data-preset", "data-style"],
	});
	observer.observe(document.body, {
		childList: true,
		subtree: true,
		attributes: true,
		attributeFilter: ["class", "data-theme-scope"],
	});
	// A client navigation swaps the page's own theme-color meta in <head>.
	observer.observe(document.head, { childList: true });
	// transitionend: a theme switch animates backgrounds; a sample taken mid-transition must be
	// redone once the color settles, or the bar keeps an in-between color.
	// visibilitychange: a tab coming back to the foreground re-samples (rAF was paused).
	const events = ["scroll", "resize", "pageshow", "transitionend", "visibilitychange"] as const;
	for (const e of events)
		window.addEventListener(e, scheduleChromeSync, { passive: true, capture: true });
	teardown = () => {
		observer.disconnect();
		for (const e of events) window.removeEventListener(e, scheduleChromeSync, { capture: true });
		cancelAnimationFrame(frame);
		clearTimeout(fallback);
		frame = 0;
		fallback = undefined;
		teardown = undefined;
	};
	scheduleChromeSync();
	return teardown;
}
