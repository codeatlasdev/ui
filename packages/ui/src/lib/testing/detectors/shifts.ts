// `observeShifts` (the `cls` detector's recorder): registered with `page.addInitScript` before navigation, so it runs in
// the page and is self-contained. `detect` reads the log it keeps on `window.__caShifts`.

export interface ShiftLog {
	total: number;
	/** `el` is the moved element; `detect` names it with the page's one selector when it reads the log (#1757). */
	entries: { value: number; el?: Element | null; selector?: string | null; rect?: DOMRectInit }[];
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
					el: s?.node?.nodeType === 1 ? (s.node as Element) : null,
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
					el: worst.el,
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
