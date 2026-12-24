// ─── A chunk that failed to load, and the one reload it earns (see `release.svelte.ts`) ──

import { isFormDirty, trackEdits } from "./form-dirty.js";

const CHUNK_ERROR =
	/Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Unable to preload CSS|Loading (CSS )?chunk [\w-]+ failed/i;

/** Whether `error` is the browser failing to load a code-split chunk, which is what a deploy does to a tab that opened before it. */
export function isChunkLoadError(error: unknown): boolean {
	const e = error as { name?: unknown; message?: unknown } | null | undefined;
	return e?.name === "ChunkLoadError" || CHUNK_ERROR.test(String(e?.message ?? error));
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

export interface ChunkRecoveryOptions {
	/** Reloads the page. @default `location.reload()` */
	reload?: () => void;
	/** The user has unsaved edits, so the page was not reloaded; show them a notice instead (`releaseWatch` sets `ready`). */
	onBlocked?: () => void;
	/** Where the one-reload claim lives. @default sessionStorage */
	storage?: Pick<Storage, "getItem" | "setItem">;
	/** How long a claim holds: an older one is free, so a tab open across two deploys recovers twice. @default the whole session */
	claimWindowMs?: number;
}

/**
 * Reloads the page once when a chunk fails to load (a tab that opened before a deploy asks for a file the new
 * build no longer has). The first chunk error of the session (or `claimWindowMs`) reloads; a second does not,
 * and surfaces as the error it is. With unsaved edits it reloads nothing and calls `onBlocked`. Listens to Vite's
 * `vite:preloadError`, rejected dynamic imports and script errors. Returns the function that stops it.
 */
export function recoverFromChunkErrors(options: ChunkRecoveryOptions = {}): () => void {
	if (typeof window === "undefined") return () => {};
	trackEdits();
	const { reload = () => location.reload() } = options;
	/** `true` when the error was ours to handle and the page is being reloaded or the user warned. */
	const handle = (error: unknown): boolean => {
		if (!isChunkLoadError(error)) return false;
		if (isFormDirty()) options.onBlocked?.();
		else if (claimChunkReload(options.storage, options.claimWindowMs)) reload();
		else return false;
		return true;
	};
	const listening = new AbortController();
	const on = (type: string, caught: (e: any) => unknown) =>
		addEventListener(
			type,
			(e) => {
				// Vite throws a preload error nobody prevented; the other two are only read.
				if (handle(caught(e)) && type[0] === "v") e.preventDefault();
			},
			listening
		);
	on("vite:preloadError", (e) => e.payload);
	on("unhandledrejection", (e) => e.reason);
	on("error", (e) => e.error ?? e.message);
	return () => listening.abort();
}
