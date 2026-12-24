// ─── Loading loops rest in a window nobody is looking at (#2655) ────────────────

export interface RestOptions {
	/** How long a window may be out of focus before the loops pause. A hidden page pauses at once. @default 5000 */
	graceMs?: number;
}

/**
 * Pauses the kit's endless animations (spinners, skeletons, indeterminate progress) while the page is hidden, or has
 * been out of focus for `graceMs`, and marks `<html data-ca-resting>` for your own. For a webview app, where a stuck
 * loader keeps the GPU busy behind other windows. Returns what stops it.
 */
export function restWhenAway({ graceMs = 5000 }: RestOptions = {}): () => void {
	if (typeof document === "undefined") return () => {};
	const root = document.documentElement;
	const paused = new Set<Animation>();
	let timer: ReturnType<typeof setTimeout> | undefined;
	let resting = false;

	// Only the endless ones: pausing an entrance or an exit would freeze it half way.
	const pause = () => {
		for (const a of document.getAnimations?.() ?? []) {
			const { animationName } = a as CSSAnimation;
			if (!animationName?.startsWith("ca-") || a.effect?.getTiming().iterations !== Infinity)
				continue;
			a.pause();
			paused.add(a);
		}
	};
	function set(next: boolean) {
		clearTimeout(timer);
		if (next === resting) return;
		resting = next;
		root.toggleAttribute("data-ca-resting", next);
		if (next) pause();
		else {
			for (const a of paused) a.play();
			paused.clear();
		}
	}
	const away = () => {
		clearTimeout(timer);
		timer = setTimeout(() => set(true), graceMs);
	};
	const back = () => set(false);
	const visibility = () => set(document.visibilityState === "hidden");
	// A loader that appears while resting starts paused too.
	const started = () => resting && pause();
	const events = new AbortController();
	const on = { signal: events.signal, capture: true };
	window.addEventListener("blur", (e) => e.target === window && away(), on);
	window.addEventListener("focus", (e) => e.target === window && back(), on);
	document.addEventListener("visibilitychange", visibility, on);
	document.addEventListener("animationstart", started, on);
	return () => {
		events.abort();
		set(false);
	};
}
