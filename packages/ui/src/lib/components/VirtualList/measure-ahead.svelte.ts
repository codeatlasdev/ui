// ─── Measure ahead while idle (#1046) ──────────────────────────────────────────────────────────────
import { aheadBand, indexAt, measuresAhead } from "./geometry.js";

interface Warmable {
	spec(): number | { rows: number } | { px: number };
	scroller(): HTMLElement | null;
	count(): number;
	offsets(): number[];
	viewport(): number;
	overscan(): number;
	measured(i: number): boolean;
}

const SLICE = 24;

/** `ahead`: extra rows to mount on each side while warming; back to 0 once the band is measured. */
export function useMeasureAhead(list: Warmable) {
	let ahead = $state(0);
	let timer: ReturnType<typeof setTimeout> | undefined;
	let run = 0;
	/** Unmeasured rows exist between `a` and `b` (inclusive). */
	const unmeasured = (a: number, b: number) => {
		for (let i = a; i <= b; i++) if (!list.measured(i)) return true;
		return false;
	};
	function warm(mine: number) {
		const scroller = list.scroller();
		if (mine !== run || !scroller || list.count() === 0) return;
		const vh = list.viewport() || 600;
		const top = scroller.scrollTop;
		const offsets = list.offsets();
		const [a, b] = aheadBand(list.spec(), top, vh, offsets);
		const first = indexAt(top, offsets);
		const last = indexAt(top + vh, offsets);
		const need = Math.max(0, first - list.overscan() - a, b - last - list.overscan());
		// Done, or the window already covers the band and some row there never got a height (hidden):
		// stop and let the window shrink back, the heights stay in the cache.
		if (!unmeasured(a, b) || ahead >= need) {
			ahead = 0;
			return;
		}
		ahead = Math.min(need, ahead + SLICE);
		// The rows mount and measure this frame; their batch flushes (one `sizeVersion++` with the anchor
		// restored) before the next slice is decided.
		requestAnimationFrame(() => requestAnimationFrame(() => warm(mine)));
	}
	return {
		get ahead() {
			return ahead;
		},
		schedule() {
			if (!measuresAhead(list.spec())) return;
			clearTimeout(timer);
			run++;
			timer = setTimeout(() => warm(run), 150);
		},
		stop() {
			clearTimeout(timer);
			run++;
		},
	};
}
