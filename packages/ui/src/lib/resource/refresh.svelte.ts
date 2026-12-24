// `@codeatlasdev/ui/resource/refresh`: the periodic refresh of `createResource` (#2475), its own subpath so a
// resource that loads once does not pay for it.

import type { Refresh } from "./resource-options.js";

/** A failing endpoint is asked less and less often, never less than every 5 minutes (unless `ms` is longer). */
const SLOWEST = 300_000;

/**
 * Loads again every `ms` ms, quietly: no `loading`, and a failure keeps `data` and sets `stale`. Pauses while the
 * page is hidden (and loads on return), skips a turn while one is in flight and waits longer after each failure.
 * Create the resource during component setup: the timer stops with it.
 *
 * ```ts
 * const charge = createResource(getCharge, { refresh: every(5000, { while: (c) => c.status === "pending" }) });
 * ```
 */
export function every<T>(ms: number, options: { while?: (data: T) => boolean } = {}): Refresh<T> {
	return (resource) => {
		/** A quiet load of ours is in flight; any other shows as `loading`. */
		let running = false;
		const due = () => {
			if (running || resource.state === "idle" || resource.state === "loading") return false;
			return resource.data === undefined || (options.while?.(resource.data) ?? true);
		};
		$effect(() => {
			let timer: ReturnType<typeof setTimeout> | undefined;
			let failures = 0;
			let stopped = false;
			const schedule = () => {
				clearTimeout(timer);
				if (stopped || document.hidden) return;
				const wait = Math.min(ms * 2 ** failures, Math.max(ms, SLOWEST));
				timer = setTimeout(tick, wait);
			};
			const tick = () => {
				clearTimeout(timer);
				if (!due()) return schedule();
				running = true;
				void resource.reload(true).then(() => {
					running = false;
					failures = resource.error === undefined ? 0 : failures + 1;
					schedule();
				});
			};
			const visibility = () => (document.hidden ? clearTimeout(timer) : tick());
			document.addEventListener("visibilitychange", visibility);
			schedule();
			return () => {
				stopped = true;
				clearTimeout(timer);
				document.removeEventListener("visibilitychange", visibility);
			};
		});
	};
}
