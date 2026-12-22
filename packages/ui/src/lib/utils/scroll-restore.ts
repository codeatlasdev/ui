/** How long a restore waits for the content to grow. */
const WAIT_MS = 3000;
/** What says the user took over. */
const INPUT = ["wheel", "touchstart", "pointerdown", "keydown", "popstate"];

/**
 * Scrolls `view` to `y`, and again each frame while the content is still too short for it (a list that loads
 * after the navigation). The user's input, a history step or `WAIT_MS` ends it. Returns the cancel.
 */
export function restoreScroll(
	view: { get(): number; set(y: number): void },
	y: number
): () => void {
	let frame = 0;
	let end = 0;
	const stop = () => {
		if (!frame) return;
		cancelAnimationFrame(frame);
		frame = 0;
		for (const type of INPUT) window.removeEventListener(type, stop, true);
	};
	const attempt = () => {
		view.set(y);
		// A zoomed page scrolls in fractions of a pixel.
		return Math.abs(view.get() - y) <= 1;
	};
	const retry = () => {
		if (attempt() || performance.now() >= end) stop();
		else frame = requestAnimationFrame(retry);
	};
	if (!attempt()) {
		end = performance.now() + WAIT_MS;
		for (const type of INPUT) window.addEventListener(type, stop, { capture: true, passive: true });
		frame = requestAnimationFrame(retry);
	}
	return stop;
}
