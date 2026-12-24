/** How big the demo of a card is drawn, so that it shows whole and is still read. */
import { trimCuts } from "./preview-cut";

/** A lone control is drawn closer, so the card does not read as empty. */
const CLOSER = 1.3;
/** Under these shares of the width a demo is centred, and counts as a lone control. */
const NARROW = 0.7;
const LONE = 0.45;
/** A tall demo is drawn smaller to show whole, down to this: under it the words stop being words. */
const FLOOR = 0.6;
/** One that does not fit even then, and a whole screen, which scrolls: smaller by this, so more of it shows. */
const TALL = 0.75;
/** The smallest words a card paints, in CSS px: a demo is not drawn smaller than keeps them this big. */
const READABLE = 9;
/** And the smallest taken for a demo that then shows whole: a field or a row left out is worse than a pixel. */
const WHOLE_AT = 8;
/** A table with a column off the card goes this small to keep it: more over than this share is a column. */
const COLUMNS_AT = 7;
const COLUMN = 1.1;
/** A faded or snapping row this much wider than its box runs on by design; a little wider, and it is just cut. */
const RUNS_ON = 1.5;
/** Parts of an app: the card is their window. */
const SCREEN = ".ca-shell, .demo-window, :has(> .ca-shell)";
// Set on the element, not through state: the measures below must see it at once.
function draw(fit: HTMLElement, scale: number) {
	fit.style.zoom = String(scale);
	fit.style.setProperty("--gx-zoom", String(scale));
}
/** How many times too big the demo is for its card at this scale, in height or in the width of what it scrolls. */
function excess(fit: HTMLElement, scale: number, room: number) {
	draw(fit, scale);
	let over = Math.max((fit.scrollHeight * scale) / room, fit.scrollWidth / fit.clientWidth);
	for (const el of fit.querySelectorAll<HTMLElement>("*")) {
		if (el.scrollWidth <= el.clientWidth + 2 || el.clientWidth < 40) continue;
		const style = getComputedStyle(el);
		if (style.overflowX === "visible" || style.textOverflow === "ellipsis") continue;
		// A carousel, a marquee or a long row of chips: shrinking the demo would not end it.
		// Tabs are choices, not a track: every one of them has to be there.
		const track =
			!el.matches('[role="tablist"], :has(> [role="tablist"])') &&
			(style.scrollSnapType !== "none" || (style.maskImage || style.webkitMaskImage) !== "none");
		if (track && el.scrollWidth > el.clientWidth * RUNS_ON) continue;
		over = Math.max(over, el.scrollWidth / el.clientWidth);
	}
	return over;
}

/** The size of the smallest words of the demo, at full size. */
function smallestWords(fit: HTMLElement) {
	let smallest = Infinity;
	for (const el of fit.querySelectorAll<HTMLElement>("*")) {
		if (![...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim()))
			continue;
		// A visually hidden label has no size to speak of.
		if (el.offsetWidth < 4 || el.offsetHeight < 4) continue;
		smallest = Math.min(smallest, parseFloat(getComputedStyle(el).fontSize));
	}
	return smallest;
}

/** `scale`, or the smaller one that brings back a column the card would lose, when there is one. */
function keepColumns(fit: HTMLElement, scale: number, least: number) {
	if (excess(fit, scale, Infinity) <= COLUMN) return scale;
	for (let next = scale - 0.05; next > least - 0.05; next -= 0.05)
		if (excess(fit, Math.max(least, next), Infinity) <= 1.005) return Math.max(least, next);
	return scale;
}

// The demo is laid out at the width of the card, as in an app. One that is too tall or too wide is drawn smaller
// until it shows whole, a narrow one is centred, a lone control is drawn closer, and nothing is cut half way.
export function fitPreview(fit: HTMLElement, host: HTMLElement) {
	if (!fit.firstElementChild) return;
	draw(fit, 1);
	fit.classList.remove("preview__fit--narrow");
	const pad = parseFloat(getComputedStyle(host).paddingBlockStart);
	const room = host.clientHeight - 2 * pad;
	const smallest = smallestWords(fit);
	const floor = Math.max(FLOOR, Math.min(1, WHOLE_AT / smallest));
	// One that does not fit is cropped at the bottom, at the size that is read.
	const tall = Math.max(TALL, floor, Math.min(1, READABLE / smallest));
	if (fit.firstElementChild.matches(SCREEN)) {
		draw(fit, tall);
		trimCuts(fit, host);
		return;
	}
	let left = Infinity;
	let right = -Infinity;
	for (const el of fit.querySelectorAll("*")) {
		if (el.firstElementChild && !el.matches("button, input, textarea, svg")) continue;
		const box = el.getBoundingClientRect();
		if (!box.width) continue;
		left = Math.min(left, box.left);
		right = Math.max(right, box.right);
	}
	const share = (right - left) / fit.clientWidth;
	if (share < NARROW) {
		// Shrunk to its content, a box with no width of its own (container queries) wraps or collapses: then it stays wide.
		const wide = fit.scrollHeight;
		fit.classList.add("preview__fit--narrow");
		if (fit.scrollHeight > wide) fit.classList.remove("preview__fit--narrow");
	}
	const over = excess(fit, 1, room);
	if (over <= 1.005) {
		if (share < LONE && fit.scrollHeight * CLOSER <= room) draw(fit, CLOSER);
	} else {
		// Drawn smaller, it is laid out wider and gets shorter: look for the largest readable scale that fits.
		let low = Math.max(floor, 1 / over);
		let high = 1;
		while (low > floor && excess(fit, low, room) > 1.005) {
			high = low;
			low = Math.max(floor, low - 0.08);
		}
		// None does: the card keeps the top of it, at a size that is read, but never loses a side for that.
		if (excess(fit, low, room) > 1.005) {
			// A pinned bar covers what is under it: there the smaller crop shows more than the bigger words do.
			const crop = fit.querySelector(".ca-sticky-actions") ? Math.max(TALL, floor) : tall;
			draw(fit, keepColumns(fit, crop, Math.max(FLOOR, Math.min(1, COLUMNS_AT / smallest))));
		} else {
			for (let i = 0; i < 3; i++) {
				const mid = (low + high) / 2;
				if (excess(fit, mid, room) > 1.005) high = mid;
				else low = mid;
			}
			draw(fit, low);
		}
	}
	trimCuts(fit, host);
}
