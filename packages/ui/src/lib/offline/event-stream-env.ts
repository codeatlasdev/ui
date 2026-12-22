// ─── What createEventStream reads from its surroundings: the `Retry-After` header and the page coming back ──

/** `Retry-After` as milliseconds: delta seconds or an HTTP date; `undefined` when absent or unreadable. */
export function retryAfterMs(value: string | null): number | undefined {
	if (!value) return undefined;
	const seconds = Number(value);
	if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
	const at = Date.parse(value);
	return Number.isNaN(at) ? undefined : Math.max(0, at - Date.now());
}

/**
 * Calls `wake` when the page comes back to the foreground: it becomes visible, or is restored from the
 * back/forward cache. Returns the function that stops it; with no document (a worker, a script) it does nothing.
 */
export function onForeground(wake: () => void): () => void {
	if (typeof document === "undefined" || typeof window === "undefined") return () => {};
	const onVisibility = () => {
		if (document.visibilityState === "visible") wake();
	};
	document.addEventListener("visibilitychange", onVisibility);
	addEventListener("pageshow", wake);
	return () => {
		document.removeEventListener("visibilitychange", onVisibility);
		removeEventListener("pageshow", wake);
	};
}

/** Whether the browser says the device has no network. */
export function offline(): boolean {
	return typeof navigator !== "undefined" && navigator.onLine === false;
}
