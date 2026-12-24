// ─── Viewport store: the visual viewport box and the on-screen keyboard ─────
// The layout viewport keeps its full height when iOS opens the keyboard or draws a floating
// browser bar; only the visual viewport shrinks and pans. Full-screen and bottom layers follow
// the visual viewport through these variables on <html> (the CSS defaults in tokens.css are the
// same values before the store runs, so the first paint does not jump):
//   --ca-app-h          visual viewport height
//   --ca-app-top        visual viewport offset from the layout viewport top (iOS pans it)
//   --ca-viewport-gap   layout viewport height below the visual viewport (keyboard, floating bar)
//   --ca-kb-inset       that gap while a keyboard is open, 0px otherwise
// and `data-ca-keyboard` while a keyboard is open. Heights come from
// documentElement.clientHeight, never window.innerHeight: on iOS that one changes with the URL bar.
import { untrack } from "svelte";
import { keyboardDetector } from "./keyboard-detector.js";

function createViewportStore() {
	let height = $state(0);
	let offsetTop = $state(0);
	let gap = $state(0);
	let keyboardOpen = $state(false);
	let teardown: (() => void) | undefined;

	/** Starts tracking (attaches once). Returns cleanup. */
	function init(): () => void {
		const vv = typeof window === "undefined" ? undefined : window.visualViewport;
		if (!vv) return () => {};
		if (teardown) return teardown;
		const html = document.documentElement;
		const keyboard = keyboardDetector(html);
		const set = (name: string, px: number) => html.style.setProperty(name, `${px}px`);
		// Not in a frame of its own: a frame later the pane trails the keyboard.
		const measure = () => {
			if (vv.scale > 1.01) return; // pinch-zoom shrinks the visual viewport too
			const layout = html.clientHeight;
			height = Math.round(vv.height);
			offsetTop = Math.round(vv.offsetTop);
			gap = Math.max(0, layout - height - offsetTop);
			keyboardOpen = keyboard(layout, height);
			set("--ca-app-h", height);
			set("--ca-app-top", offsetTop);
			set("--ca-viewport-gap", gap);
			set("--ca-kb-inset", keyboardOpen ? gap : 0);
			html.toggleAttribute("data-ca-keyboard", keyboardOpen);
		};
		vv.addEventListener("resize", measure);
		vv.addEventListener("scroll", measure);
		// Untracked: `init` runs in the effect that opens a layer, which would open it again on every resize.
		untrack(measure);
		teardown = () => {
			vv.removeEventListener("resize", measure);
			vv.removeEventListener("scroll", measure);
			for (const name of ["--ca-app-h", "--ca-app-top", "--ca-viewport-gap", "--ca-kb-inset"])
				html.style.removeProperty(name);
			html.removeAttribute("data-ca-keyboard");
			height = offsetTop = gap = 0;
			keyboardOpen = false;
			teardown = undefined;
		};
		return teardown;
	}

	return {
		/** Pixels of the layout viewport below the visual viewport while a keyboard is open (0 when closed). */
		get keyboardInset() {
			return keyboardOpen ? gap : 0;
		},
		/** A keyboard takes at least 120px: from the visual viewport alone (iOS), or from both under a focused field (Android `resizes-content`). */
		get keyboardOpen() {
			return keyboardOpen;
		},
		/** Visual viewport height in pixels (0 before `init`). */
		get height() {
			return height;
		},
		/** Visual viewport offset from the top of the layout viewport, in pixels. */
		get offsetTop() {
			return offsetTop;
		},
		/** Layout viewport height below the visual viewport (keyboard or floating browser bar), in pixels. */
		get gap() {
			return gap;
		},
		init,
	};
}

/** Visual viewport tracker: `viewport.height`, `offsetTop`, `gap`, `keyboardOpen` and `keyboardInset`, mirrored to `--ca-app-h`, `--ca-app-top`, `--ca-viewport-gap`, `--ca-kb-inset` and `data-ca-keyboard` on `<html>`. Modal layers start it; call `viewport.init()` yourself for other UI. It returns a cleanup. */
export const viewport = createViewportStore();
