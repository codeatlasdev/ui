// ─── A chunk that failed to load, and the one reload it earns (see `release.svelte.ts`) ──

const CHUNK_ERROR =
	/Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Unable to preload CSS|Loading (CSS )?chunk [\w-]+ failed/i;

/** Whether `error` is the browser failing to load a code-split chunk, which is what a deploy does to a tab that opened before it. */
export function isChunkLoadError(error: unknown): boolean {
	if (typeof error === "string") return CHUNK_ERROR.test(error);
	if (typeof error !== "object" || error === null) return false;
	const e = error as { name?: unknown; message?: unknown };
	return (
		e.name === "ChunkLoadError" || (typeof e.message === "string" && CHUNK_ERROR.test(e.message))
	);
}

const CHUNK_RELOAD_KEY = "ca-chunk-reload";

/**
 * The right to reload for a chunk error: `true` the first time in this tab's session, `false` after (until the
 * claim is `windowMs` old), so a chunk that is missing for good (not a deploy) cannot reload the page in a loop.
 * `false` too when `sessionStorage` is blocked, where the claim cannot be remembered.
 */
export function claimChunkReload(
	storage?: Pick<Storage, "getItem" | "setItem">,
	windowMs = Number.POSITIVE_INFINITY
): boolean {
	try {
		const store = storage ?? sessionStorage;
		const claimed = store.getItem(CHUNK_RELOAD_KEY);
		// A value that is not a time stays claimed.
		if (claimed && !(Date.now() - Number(claimed) >= windowMs)) return false;
		store.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
		return true;
	} catch {
		return false;
	}
}
