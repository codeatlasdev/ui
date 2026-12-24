// What an open layer needs on a touch screen (#2866). Loaded when one opens there.
import { holdPage, revealField } from "../actions/hold-field.js";
import { takesKeys } from "../stores/keyboard-detector.js";
import type { LayerOptions } from "./layer.js";

/** Chromium only; not in TypeScript's DOM library yet. */
interface CloseWatcher {
	onclose: ((e: Event) => void) | null;
	destroy(): void;
}

/** What the stack keeps of an open layer. */
export interface Entry {
	node: HTMLElement;
	kind: LayerOptions["kind"];
	opts: LayerOptions;
	/** Popover/hint only, while hosted in a modal: a comment left in the owner's range where the node was declared. */
	home?: Comment;
	dismiss(type: "escape" | "pointerdown" | "focusin", e: Event): void;
}

/** An Escape this recent is the reason of a close request: the layer stack has handled the key already. */
const SAME_PRESS = 50;

/** Between a list and the edge of the screen or the keyboard. */
const GAP = 12;
/** A list with less room than this is not worth opening there: its field goes to the top of the page. */
const ENOUGH = 200;

/**
 * Keeps `--ca-available-height` the room a list has beside its anchor on the visible part of the screen. CSS anchor
 * positioning fits a layer to the layout viewport, which on an iPhone goes on under the keyboard.
 */
function fit(el: HTMLElement, anchor: Element, signal: AbortSignal): void {
	const vv = window.visualViewport;
	if (!vv || !el.style.getPropertyValue("position-anchor")) return;
	const room = () => {
		const a = anchor.getBoundingClientRect();
		const own = el.getBoundingClientRect();
		// In page pixels: iOS gives a box from the top of what is seen, others from the top of the layout (#2872).
		const top = vv.pageTop - window.scrollY;
		if (own.bottom <= a.top + 1) return a.top - top;
		return own.top >= a.bottom - 1 ? top + vv.height - a.bottom : vv.height;
	};
	const measure = () => {
		if (el.contains(document.activeElement) && takesKeys() && room() < ENOUGH)
			anchor.scrollIntoView({ block: "start" });
		el.style.setProperty("--ca-available-height", `${Math.max(0, Math.round(room() - GAP))}px`);
	};
	measure();
	vv.addEventListener("resize", measure, { signal });
	vv.addEventListener("scroll", measure, { signal });
}

/**
 * - The keyboard shortens the layer: the focused field stays in view, and an iPhone does not move the page to it.
 * - Android's Back (Chrome 126 and later) is a close request, not a key: `cancel` on a modal `<dialog>`, a
 *   `CloseWatcher` for a menu or a list. It is reported like Escape. A browser without them leaves the page.
 */
export function touchLayer({ node: el, kind, opts, dismiss }: Entry): () => void {
	const events = new AbortController();
	const { signal } = events;
	const stop = () => events.abort();
	if (kind === "hint") return stop;
	let key = -SAME_PRESS;
	document.addEventListener(
		"keydown",
		(e) => {
			if (e.key === "Escape") key = performance.now();
		},
		{ capture: true, signal }
	);
	const request = (e: Event) => {
		if (performance.now() - key > SAME_PRESS) dismiss("escape", e);
	};

	if (el instanceof HTMLDialogElement) {
		revealField(el, signal);
		holdPage(el, signal);
		// What is open is in the URL: Back is the app's navigation, and a dismissal would add an entry to it (#2870).
		if (opts.history === false) el.setAttribute("closedby", "none");
		else {
			el.addEventListener("cancel", request, { signal });
			// A second Back in a row cannot be refused: the browser closed the element by itself.
			el.addEventListener("close", (e) => el.open || el.dataset.state === "closed" || request(e), {
				signal,
			});
		}
		return stop;
	}
	if (opts.anchor) fit(el, opts.anchor, signal);
	const { CloseWatcher } = window as { CloseWatcher?: new () => CloseWatcher };
	const watch = () => {
		if (!CloseWatcher || signal.aborted) return;
		const watcher = new CloseWatcher();
		watcher.onclose = (e) => {
			request(e);
			// It serves once; the layer may have refused (a list that clears its search first).
			watch();
		};
		signal.addEventListener("abort", () => watcher.destroy());
	};
	watch();
	return stop;
}
