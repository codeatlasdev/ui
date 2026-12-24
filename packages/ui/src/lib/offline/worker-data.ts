// ─── @codeatlasdev/ui/offline/worker-data: user data offline, in the app service worker ────────────────────
// Its own entry, so a worker without it does not ship it. It adds a `fetch` listener of its own next to
// `createAppServiceWorker`, which never answers these requests (they are neither navigations nor static files).

import { matches } from "./push-payload.js";
import { networkFirst, type WorkerScope } from "./worker-cache.js";

/** Cache of the answers: `CLEAR_USER_CACHES` deletes it with the user's other caches. */
export const DATA_CACHE = "app-data";

export interface DataCacheOptions {
	/** Paths of user data (API reads, `"/app/"`): a string matches the start of the path, a RegExp is tested on it. */
	match: readonly (string | RegExp)[];
	/** Ceiling of the cache; the oldest answers go first. @default 50 */
	max?: number;
	/** The worker global scope; `self` when omitted. Tests pass a fake. */
	worker?: WorkerScope;
}

/**
 * Serves same-origin GET requests whose path matches `match` from the network first, and the last good answer when
 * the network fails, so an installed app shows what it last saw while offline. Only a plain 200 is kept, never one
 * with `Vary: *` or a redirect to another origin; `private` and `no-store` answers of the paths you
 * list are kept, since that is what user data carries. The cache has no per-person key: send `CLEAR_USER_CACHES`
 * on sign-out and on sign-in, or the next person reads it offline. A worker cannot see `Set-Cookie`: keep the
 * paths that set one out of `match`. Call it after `createAppServiceWorker`.
 */
export function createDataCache(options: DataCacheOptions): void {
	const worker = options.worker ?? (self as unknown as WorkerScope);
	const max = options.max ?? 50;
	worker.addEventListener(
		"fetch",
		(event: {
			request: Parameters<typeof networkFirst>[3];
			respondWith(r: Promise<Response>): void;
		}) => {
			const { request } = event;
			const url = new URL(request.url);
			if (
				request.method === "GET" &&
				request.mode !== "navigate" &&
				url.origin === worker.location.origin &&
				matches(options.match, url.pathname)
			)
				event.respondWith(networkFirst(worker, DATA_CACHE, max, request));
		}
	);
}
