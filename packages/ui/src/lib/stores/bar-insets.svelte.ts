import type { Attachment } from "svelte/attachments";
import { warnTrappedBar } from "./bar-trap.js";

// ─── Bar insets: one registry for every fixed or sticky bar ─────────────────────
// A bar on the top or bottom edge of the screen (BottomNav, a mobile header, StickyActions, a consent
// banner) registers itself per edge; a ResizeObserver keeps its size current and it unregisters when it
// is destroyed. The registry sums them and publishes the result on <html>, where whatever floats over the
// page or must clear a bar reads it (rule `fixed-bar-cover`: nothing sits under another bar):
//   --ca-inset-top | --ca-inset-bottom   what a `reserve` bar (fixed, out of flow) covers from the screen
//                                        edge: the page padding. A bar's size includes its own safe-area.
//   --ca-float-top | --ca-float-bottom   the inset plus the sticky or dismissible bars resting on that
//                                        edge: where a toast, a FAB or a corner character may start.
// Both are removed while no bar is registered on the edge (a consumer's `var(--token, fallback)` keeps its layout).

export type BarEdge = "top" | "bottom";
export interface BarOptions {
	/**
	 * `true` (default): a fixed bar that takes the page's edge, so the page pads for it (BottomNav).
	 * `false`: a sticky or dismissible bar that is in the page's flow or may come and go; only floating layers clear it.
	 */
	reserve?: boolean;
}

const SIDES = ["top", "bottom"] as const;
const bars = new Map<HTMLElement, Required<BarOptions> & { edge: BarEdge }>();
const inset = $state({ top: 0, bottom: 0 });
const float = $state({ top: 0, bottom: 0 });
let observer: ResizeObserver | undefined;
let frame = 0;

function measure() {
	if (typeof document === "undefined") return;
	const root = document.documentElement;
	const count = { top: 0, bottom: 0 };
	const sum = { top: 0, bottom: 0 };
	const loose: { el: HTMLElement; edge: BarEdge; top: number; bottom: number }[] = [];
	for (const [el, { edge, reserve }] of bars) {
		count[edge]++;
		const style = getComputedStyle(el);
		const r = el.getBoundingClientRect();
		// A bar that is not displayed has no height.
		if (!r.height || style.position === "static") continue;
		if (!reserve) loose.push({ el, edge, top: r.top, bottom: r.bottom });
		else if (style.position === "fixed")
			sum[edge] += Math.max(0, Math.ceil(edge === "top" ? r.bottom : root.clientHeight - r.top));
		else sum[edge] += Math.ceil(r.height);
	}
	const reach = { ...sum };
	for (const bar of loose) {
		// A bar inside another one (a mobile header in the shell's sticky header) is the same bar.
		if (loose.some((outer) => outer !== bar && outer.el.contains(bar.el))) continue;
		// A sticky bar counts only while it rests against the clearance line of its edge.
		const h = Math.ceil(bar.bottom - bar.top);
		if (
			bar.edge === "top"
				? bar.top <= sum.top + 2 && bar.bottom > 0
				: bar.bottom >= root.clientHeight - sum.bottom - 2 && bar.top < root.clientHeight
		)
			reach[bar.edge] += h;
	}
	for (const side of SIDES) {
		inset[side] = sum[side];
		float[side] = reach[side];
		for (const [name, px] of Object.entries({ inset: sum[side], float: reach[side] })) {
			const token = `--ca-${name}-${side}`;
			// An empty value removes the property. The same one, written on every scroll, restyles the page each time.
			const value = count[side] ? `${px}px` : "";
			if (root.style.getPropertyValue(token) !== value) root.style.setProperty(token, value);
		}
	}
}

function schedule() {
	if (frame) return;
	frame = requestAnimationFrame(() => {
		frame = 0;
		measure();
	});
}

function listen(on: boolean) {
	const method = on ? "addEventListener" : "removeEventListener";
	window[method]("resize", schedule);
	window[method]("scroll", schedule, { capture: true, passive: true });
}

function register(el: HTMLElement, edge: BarEdge, options: BarOptions = {}): () => void {
	if (bars.size === 0) {
		listen(true);
		observer = new ResizeObserver(measure);
	}
	bars.set(el, { edge, reserve: options.reserve ?? true });
	observer?.observe(el);
	measure();
	return () => {
		if (!bars.delete(el)) return;
		observer?.unobserve(el);
		if (bars.size === 0) {
			observer?.disconnect();
			listen(false);
			cancelAnimationFrame(frame);
			frame = 0;
		}
		measure();
	};
}

export const barInsets = {
	/** Reactive px the fixed bars on the top edge cover (the page's top padding). */
	get top() {
		return inset.top;
	},
	/** Reactive px the fixed bars on the bottom edge cover (the page's bottom padding). */
	get bottom() {
		return inset.bottom;
	},
	/** Reactive px from the top edge a floating layer must clear: the inset plus the sticky bars resting there. */
	get floatTop() {
		return float.top;
	},
	/** Reactive px from the bottom edge a floating layer must clear: the inset plus the sticky bars resting there. */
	get floatBottom() {
		return float.bottom;
	},
	/** Registers `el` as a bar on `edge`; returns the cleanup that unregisters it. Use `fixedBar` in a template. */
	register,
	/** Measures every bar now (after a change the observers cannot see, such as a media query flipping `position`). */
	measure,
};

/** `{@attach fixedBar("bottom")}` on a bar: registers its size on that edge for as long as it is mounted (`reserve: false` for a sticky or dismissible bar). */
export function fixedBar(edge: BarEdge, options?: BarOptions): Attachment<HTMLElement> {
	return (el) => (warnTrappedBar(el), register(el, edge, options));
}
