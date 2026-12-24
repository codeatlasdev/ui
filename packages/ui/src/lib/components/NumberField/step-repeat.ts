// A step button held down repeats (#2841).

/** Before the first repeat, and between repeats, in ms. */
const DELAY = 400;
const EVERY = 75;

/**
 * `down` on `pointerdown` starts it; `step` runs after 400 ms and then every 75 ms while it answers `true`, until
 * the pointer is released, cancelled (a touch that scrolls) or leaves the button. `done` runs once after a hold.
 * `held` says whether a click is the end of a hold, which already stepped.
 */
export function stepRepeat(done: () => void) {
	let timer: ReturnType<typeof setTimeout> | undefined;
	let repeated = false;
	let release: (() => void) | undefined;

	function stop() {
		clearTimeout(timer);
		release?.();
	}

	return {
		stop,
		down(e: PointerEvent, step: () => boolean) {
			stop();
			repeated = false;
			if (e.button > 0) return;
			const button = e.currentTarget as HTMLElement;
			// Touch captures the pointer: without this it never "leaves".
			if (button.hasPointerCapture?.(e.pointerId)) button.releasePointerCapture(e.pointerId);
			const end = () => {
				stop();
				if (repeated) done();
			};
			// On the window: a button that reaches its limit is disabled and gets no `pointerup`.
			const events = ["pointerup", "pointercancel", "blur"] as const;
			for (const name of events) window.addEventListener(name, end);
			button.addEventListener("pointerleave", end);
			release = () => {
				release = undefined;
				for (const name of events) window.removeEventListener(name, end);
				button.removeEventListener("pointerleave", end);
			};
			const tick = () => {
				if (!step()) return;
				repeated = true;
				timer = setTimeout(tick, EVERY);
			};
			timer = setTimeout(tick, DELAY);
		},
		/** A keyboard click (`detail` 0) is never the end of a hold. */
		held(e: MouseEvent): boolean {
			const was = repeated && e.detail !== 0;
			repeated = false;
			return was;
		},
	};
}
