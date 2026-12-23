// ─── What the event streams read from their surroundings: the body, the `Retry-After` header, the page coming back ──

/**
 * Reads a server-sent events body and gives `read` each block (the lines between two blank ones). Ends with the body, or
 * when `read` returns `true`: the result says which. `alive` runs for every chunk of bytes.
 */
export async function readBlocks(
	body: ReadableStream<Uint8Array>,
	read: (block: string) => boolean | void,
	alive?: () => void
): Promise<boolean> {
	const reader = body.getReader();
	const decoder = new TextDecoder();
	let buffer = "";
	for (;;) {
		const { done, value } = await reader.read();
		if (done) return false;
		alive?.();
		buffer += decoder.decode(value, { stream: true }).replace(/\r\n?/g, "\n");
		const blocks = buffer.split("\n\n");
		buffer = blocks.pop() ?? "";
		for (const block of blocks) if (read(block)) return true;
	}
}

/** `Retry-After` as milliseconds: delta seconds or an HTTP date; `undefined` when absent or unreadable. */
export function retryAfterMs(value: string | null): number | undefined {
	if (!value) return undefined;
	const ms = Number.isNaN(+value) ? Date.parse(value) - Date.now() : +value * 1000;
	return Number.isFinite(ms) ? Math.max(0, ms) : undefined;
}

/**
 * Calls `wake` when the page comes back to the foreground: it becomes visible, or is restored from the
 * back/forward cache, until `until` is aborted. With no document (a worker, a script) it does nothing.
 */
export function onForeground(wake: () => void, until: AbortController): void {
	if (typeof document === "undefined") return;
	document.addEventListener(
		"visibilitychange",
		() => {
			if (document.visibilityState === "visible") wake();
		},
		until
	);
	addEventListener("pageshow", wake, until);
}

/** Whether the browser says the device has no network. */
export function offline(): boolean {
	return typeof navigator !== "undefined" && navigator.onLine === false;
}
