import { commits, trackDrag } from "../primitives/gesture.js";
import { isStandalone } from "../pwa/detect.js";
import { attachable } from "./attachable.js";

export interface EdgeSwipeBackOptions {
	/** Goes back. Default `history.back()`, which the overlay-history bridge turns into "close the open Sheet". */
	onback?: () => void;
	/** Width of the strip along the start edge that takes the gesture, in px. Default 20. */
	edge?: number;
	/** Share of the viewport width the drag must cover. Default 1/3. */
	fraction?: number;
}

/**
 * Back by dragging from the start edge, for an app installed to the home screen: there is no browser Back
 * there (iOS draws none), so the gesture the browser would give is brought in. Put it on the app root.
 * Only runs in standalone display mode (a PWA window or iOS home-screen app); in a normal tab it adds nothing.
 *
 * A fixed strip (`data-ca-edge-swipe`, `edge` px wide, `touch-action: pan-y`) along the left edge (the right
 * in RTL) takes the drag; it covers that strip, so keep tap targets off the first 20px. A drag that
 * covers `fraction` of the width, mostly sideways, calls `onback`; a vertical drag is a scroll and is ignored.
 * While it is dragged the root carries `data-ca-swiping-back`, `--ca-swipe-progress` (0 to 1 at the commit
 * distance) and `--ca-swipe-offset` (the finger's travel in px up to the viewport width, negative in RTL), for
 * a page that follows the finger: `main { translate: var(--ca-swipe-offset, 0px) }`.
 * Touch and pen only. Screen reader and keyboard users have the Back button (`PageBack`).
 * @example `<div class="app" {@attach edgeSwipeBack()}>…</div>`
 */
export const edgeSwipeBack = /* @__PURE__ */ attachable<
	HTMLElement,
	EdgeSwipeBackOptions | undefined
>((node, param) => {
	if (!isStandalone()) return {};
	let opts = param ?? {};
	const rtl = getComputedStyle(node).direction === "rtl";
	const dir = rtl ? -1 : 1;
	const need = () => (opts.fraction ?? 1 / 3) * window.innerWidth;

	const strip = document.createElement("div");
	strip.setAttribute("data-ca-edge-swipe", "");
	strip.setAttribute("aria-hidden", "true");
	Object.assign(strip.style, {
		position: "fixed",
		insetBlock: "0",
		insetInlineStart: "0",
		width: `${opts.edge ?? 20}px`,
		touchAction: "pan-y",
		zIndex: "var(--ca-z-fixed)",
	});
	node.append(strip);

	const clear = () => {
		node.removeAttribute("data-ca-swiping-back");
		node.style.removeProperty("--ca-swipe-progress");
		node.style.removeProperty("--ca-swipe-offset");
	};
	const stop = trackDrag(strip, () => ({
		axis: "x",
		direction: dir,
		pointerTypes: ["touch", "pen"],
		onStart: () => node.setAttribute("data-ca-swiping-back", ""),
		onMove(d) {
			const travel = Math.min(window.innerWidth, Math.max(0, d.dx * dir));
			node.style.setProperty("--ca-swipe-progress", String(Math.min(1, travel / need())));
			node.style.setProperty("--ca-swipe-offset", `${travel * dir}px`);
		},
		onEnd(d) {
			clear();
			// Mostly sideways: a drag that wandered further down than across is a scroll that happened to start here.
			if (Math.abs(d.dy) <= Math.abs(d.dx) && commits(d.dx * dir, need()))
				(opts.onback ?? (() => history.back()))();
		},
		onCancel: clear,
	}));

	return {
		update(next) {
			opts = next ?? {};
			strip.style.width = `${opts.edge ?? 20}px`;
		},
		destroy() {
			stop();
			clear();
			strip.remove();
		},
	};
});
