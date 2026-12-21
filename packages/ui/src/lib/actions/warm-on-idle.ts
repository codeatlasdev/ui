import { type Attachable, attachable } from "./attachable.js";

/** The browser's Network Information API, which `lib.dom` does not type. */
interface Connection {
	saveData?: boolean;
	effectiveType?: string;
}

export interface WarmOnIdleOptions {
	/** Routes to load (`"/orders"`): the pages a user is likely to open next. */
	routes: readonly string[];
	/** Longest wait for an idle moment before loading anyway, in ms. @default 2000 */
	timeout?: number;
}

/** The loader a router gives you: SvelteKit's `preloadCode`, or your own `import()` map. */
export type RoutePreloader = (route: string) => Promise<unknown>;

/** Whether the user asked for less data, or the connection cannot carry a speculative download. */
function savingData(): boolean {
	const connection = (navigator as Navigator & { connection?: Connection }).connection;
	return (
		!!connection?.saveData ||
		connection?.effectiveType === "slow-2g" ||
		connection?.effectiveType === "2g"
	);
}

/** `requestIdleCallback`, with a timer where Safari has none. */
function whenIdle(run: () => void, timeout: number): () => void {
	if (typeof requestIdleCallback === "function") {
		const handle = requestIdleCallback(run, { timeout });
		return () => cancelIdleCallback(handle);
	}
	const handle = setTimeout(run, 200);
	return () => clearTimeout(handle);
}

/**
 * Builds `warmOnIdle` around a route loader. `warmOnIdle` from `@codeatlasdev/ui/kit` is this with
 * SvelteKit's `preloadCode`; use this one directly with any other router.
 */
export function createWarmOnIdle(
	preload: RoutePreloader
): Attachable<HTMLElement, WarmOnIdleOptions | readonly string[]> {
	return attachable((_node, param) => {
		const read = (p: WarmOnIdleOptions | readonly string[]): WarmOnIdleOptions =>
			Array.isArray(p) ? { routes: p } : (p as WarmOnIdleOptions);
		let options = read(param);
		const done = new Set<string>();
		let cancel: (() => void) | undefined;
		let touching = 0;
		let destroyed = false;

		const touchStart = () => {
			touching++;
			cancel?.();
			cancel = undefined;
		};
		const touchEnd = () => {
			touching = Math.max(0, touching - 1);
			if (!touching) schedule();
		};
		const noTouch = (type: string, fn: () => void) =>
			addEventListener(type, fn, { capture: true, passive: true });
		noTouch("pointerdown", touchStart);
		noTouch("pointerup", touchEnd);
		noTouch("pointercancel", touchEnd);

		/** One route per idle slot, so a long list never holds the thread. */
		function schedule() {
			cancel?.();
			cancel = undefined;
			if (destroyed || touching || savingData()) return;
			const next = options.routes.find((r) => !done.has(r));
			if (next === undefined) return;
			cancel = whenIdle(() => {
				cancel = undefined;
				// A touch that began while we waited: the finger has priority, try again once it lifts.
				if (touching || savingData()) return;
				done.add(next);
				void Promise.resolve(preload(next))
					.catch(() => {})
					.finally(schedule);
			}, options.timeout ?? 2000);
		}

		schedule();
		return {
			update(next) {
				options = read(next);
				schedule();
			},
			destroy() {
				destroyed = true;
				cancel?.();
				removeEventListener("pointerdown", touchStart, { capture: true });
				removeEventListener("pointerup", touchEnd, { capture: true });
				removeEventListener("pointercancel", touchEnd, { capture: true });
			},
		};
	});
}
