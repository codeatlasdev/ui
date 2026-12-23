/** Frame timing of `VirtualList`'s imperative scroll (`scrollToKey`, `scrollToBottom`). */

/** Resolves after `n` animation frames: the rows a jump mounted have been laid out and measured. */
export const frames = (n: number) =>
	new Promise<void>((resolve) => {
		let k = 0;
		const step = () => (++k >= n ? resolve() : requestAnimationFrame(step));
		requestAnimationFrame(step);
	});

/**
 * Eases from `from` to `target()` in `ms` milliseconds (cubic out), whatever the frame rate (#2656), calling `set` with each position. `target` is re-read every
 * frame (rows measure on the way); `alive()` turning false (the reader took over) stops it.
 */
export function easeScroll(
	from: number,
	target: () => number,
	set: (y: number) => void,
	alive: () => boolean,
	ms: number
) {
	return new Promise<void>((resolve) => {
		let start: number | undefined;
		const step = (now: number) => {
			if (!alive()) return resolve();
			start ??= now;
			const p = ms > 0 ? Math.min(1, (now - start) / ms) : 1;
			set(from + (target() - from) * (1 - (1 - p) ** 3));
			if (p < 1) requestAnimationFrame(step);
			else resolve();
		};
		requestAnimationFrame(step);
	});
}
