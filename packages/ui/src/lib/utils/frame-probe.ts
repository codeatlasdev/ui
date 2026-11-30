/** What a frame probe needs from the page; the defaults are the real ones, tests inject a fake clock. */
export interface FrameProbeOptions {
	/** Schedules `cb` for the next frame with its timestamp in ms. @default requestAnimationFrame */
	raf?: (cb: (time: number) => void) => number;
	/** Cancels a scheduled frame. @default cancelAnimationFrame */
	cancel?: (id: number) => void;
	/** False while the page is in the background: no frame counts, the window starts over. */
	visible: () => boolean;
	/** Valid frame times to collect. @default 60 */
	frames?: number;
	/** Frames to ignore first: hydration and first layout are slow on every device. @default 8 */
	warmup?: number;
	/** The window is low when its median frame time is above this, in ms (under 25 fps). @default 40 */
	slowMs?: number;
	/** A gap above this is a pause (throttled or suspended tab), not a slow frame, in ms. @default 1000 */
	pauseMs?: number;
	/** Called once with the verdict. */
	done: (verdict: "low" | "high", median: number) => void;
}

/** Median of the numbers, 0 for none. */
export function median(values: readonly number[]): number {
	if (!values.length) return 0;
	const s = [...values].sort((a, b) => a - b);
	const m = s.length >> 1;
	return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/**
 * Samples frame times and decides once (#665): `low` when the median of `frames` valid frame times is
 * above `slowMs`, `high` otherwise. A median, not a mean, so one long frame (a GC pause, a route change)
 * decides nothing; 40 ms is clearly bad (a 60 Hz screen paints every 16.7 ms, a 30 Hz-capped one every
 * 33.3 ms) so a power-saving cap is not mistaken for a weak GPU. A frame seen while the page is hidden,
 * and a gap above `pauseMs`, restart the window: a background tab is never measured. Returns a cancel.
 */
export function probeFrames(o: FrameProbeOptions): () => void {
	const raf = o.raf ?? ((cb) => requestAnimationFrame(cb));
	const cancel = o.cancel ?? ((id) => cancelAnimationFrame(id));
	const frames = o.frames ?? 60;
	const warmup = o.warmup ?? 8;
	const slowMs = o.slowMs ?? 40;
	const pauseMs = o.pauseMs ?? 1000;
	let samples: number[] = [];
	let skipped = 0;
	let last: number | undefined;
	let id = 0;
	let stopped = false;

	const tick = (time: number) => {
		if (stopped) return;
		const seen = o.visible();
		if (!seen || last === undefined || time - last > pauseMs) {
			samples = [];
			skipped = 0;
		} else if (skipped < warmup) skipped++;
		else samples.push(time - last);
		last = seen ? time : undefined;
		if (samples.length >= frames) {
			const m = median(samples);
			o.done(m > slowMs ? "low" : "high", m);
			return;
		}
		id = raf(tick);
	};
	id = raf(tick);
	return () => {
		stopped = true;
		cancel(id);
	};
}
