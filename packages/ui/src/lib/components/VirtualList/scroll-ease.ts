/** Frame timing of `VirtualList`'s imperative scroll (`scrollToKey`, `scrollToBottom`). */

/** Resolves after `n` animation frames: the rows a jump mounted have been laid out and measured. */
export const frames = (n: number) =>
	new Promise<void>((resolve) => {
		let k = 0;
		const step = () => (++k >= n ? resolve() : requestAnimationFrame(step));
		requestAnimationFrame(step);
	});

/**
 * Eases from `from` to `target()` in 18 frames (cubic out), calling `set` with each position. `target` is re-read every
 * frame (rows measure on the way); `alive()` turning false (the reader took over) stops it.
 */
export function easeScroll(
	from: number,
	target: () => number,
	set: (y: number) => void,
	alive: () => boolean
) {
	return new Promise<void>((resolve) => {
		let k = 0;
		const step = () => {
			if (!alive()) return resolve();
			const p = Math.min(1, ++k / 18);
			set(from + (target() - from) * (1 - (1 - p) ** 3));
			if (p < 1) requestAnimationFrame(step);
			else resolve();
		};
		requestAnimationFrame(step);
	});
}
