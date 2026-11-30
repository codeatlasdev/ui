// ─── Page visibility (#662): one shared signal for "the page is in the background" ───────────────

/** Finish every finite animation that is still running: it lands on its end state, no catch-up burst. */
function settle() {
	if (typeof document.getAnimations !== "function") return;
	for (const a of document.getAnimations()) {
		if (a.playState !== "running") continue;
		const timing = a.effect?.getComputedTiming();
		if (timing && timing.iterations !== Infinity && timing.endTime !== Infinity) a.finish();
	}
}

function createPageVisibility() {
	let visible = $state(typeof document === "undefined" || document.visibilityState !== "hidden");
	let users = 0;
	let detach: (() => void) | undefined;

	function read() {
		const now = document.visibilityState !== "hidden";
		if (now === visible) return;
		visible = now;
		document.documentElement.toggleAttribute("data-ca-hidden", !now);
		if (now) {
			// What the page changed while hidden starts animating on the first frame back: settle now and
			// once more on that frame, so the user sees the end state, not a replay.
			settle();
			requestAnimationFrame(settle);
		}
	}

	return {
		/** False while the page is in the background (another tab, a minimised window or webview). */
		get visible() {
			return visible;
		},
		/**
		 * Start following the page (`visibilitychange`, `pageshow`). Shared: each caller gets its own
		 * cleanup, and the listeners go with the last one. While hidden `<html data-ca-hidden>` is set;
		 * on show, finite animations jump to their end (an endless spinner keeps running). The kit's
		 * Toaster and Carousel start it; an app reads `pageVisibility.visible` to pause its own work.
		 */
		init(): () => void {
			if (typeof document === "undefined") return () => {};
			users++;
			if (!detach) {
				read();
				document.addEventListener("visibilitychange", read);
				window.addEventListener("pageshow", read);
				detach = () => {
					document.removeEventListener("visibilitychange", read);
					window.removeEventListener("pageshow", read);
					detach = undefined;
				};
			}
			let done = false;
			return () => {
				if (done) return;
				done = true;
				if (--users === 0) detach?.();
			};
		},
	};
}

/** Whether the page is in the foreground, shared by the kit's timers and the app (#662). */
export const pageVisibility = createPageVisibility();
