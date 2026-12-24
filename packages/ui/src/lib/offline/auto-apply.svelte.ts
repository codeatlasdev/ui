// `releaseWatch({ autoApply })`: take a waiting version at a moment the person loses nothing (#2594).
import { CLAIM, claim, held } from "./auto-apply-guard.js";
import type { ReleaseWatch } from "./release.svelte.js";

/** When a waiting version may be applied by itself. */
export type AutoApply = "hidden" | "navigation" | "idle";

const IDLE_MS = 5 * 60_000;
const INPUT = ["pointerdown", "keydown", "input", "scroll", "touchstart"];

export function autoApply(
	when: AutoApply[],
	release: ReleaseWatch,
	checked: Promise<void>,
	required: () => boolean,
	signal: AbortSignal
) {
	if (signal.aborted) return;
	const on = (target: EventTarget, type: string, run: () => void) =>
		target.addEventListener(type, run, { capture: true, passive: true, signal });
	const attempt = () => {
		if (release.ready && !required() && !held() && claim()) void release.apply();
	};
	const hidden = () => {
		if (when.includes("hidden") && document.visibilityState === "hidden") attempt();
	};
	// This build is current: the next version may be applied by itself again.
	void checked.then(() => {
		try {
			if (!release.ready) sessionStorage.removeItem(CLAIM);
		} catch {}
	});
	on(document, "visibilitychange", hidden);
	// A version found while the tab is already hidden.
	const unwatch = $effect.root(() => {
		$effect(() => {
			if (release.ready) queueMicrotask(hidden);
		});
	});
	if (when.includes("navigation")) {
		let path = location.pathname;
		const moved = () => {
			if (location.pathname === path) return;
			path = location.pathname;
			attempt();
		};
		// The Navigation API sees every router; where it is missing, only back and forward are seen.
		const { navigation } = window as { navigation?: EventTarget };
		if (navigation) on(navigation, "currententrychange", moved);
		else on(window, "popstate", moved);
	}
	let idle: ReturnType<typeof setTimeout> | undefined;
	if (when.includes("idle")) {
		const wait = () => {
			clearTimeout(idle);
			idle = setTimeout(() => {
				attempt();
				wait();
			}, IDLE_MS);
		};
		for (const type of INPUT) on(window, type, wait);
		wait();
	}
	signal.addEventListener("abort", () => {
		clearTimeout(idle);
		unwatch();
	});
}
