// ─── App service worker ───────────────────────────────────────────────────────
// The worker bundle loads this file through `@codeatlasdev/ui/offline/worker`, so it never pulls in the package root
// (every `.svelte` component) or the page half of `./offline`: the only imports are the push half below, whose files
// import nothing else.

import { matches } from "./push-payload.js";
import { cacheFirst, type WorkerRequest, type WorkerScope } from "./worker-cache.js";
import { fromNetwork, type NavigationEvent, offlineAnswer } from "./worker-navigation.js";

export { type PushPayload, resolveClickUrl } from "./push-payload.js";
export type {
	PushScope,
	PushSubscriptionRecord,
	PushWorkerApi,
	PushWorkerOptions,
} from "./push-worker.js";
export { createPushWorker } from "./push-worker.js";
export type { WorkerRequest, WorkerScope } from "./worker-cache.js";

/** Cache name prefix of everything the worker owns: the shell caches and the assets cache. */
export const WORKER_CACHE_PREFIX = "ca-";

/** The page asks the waiting worker to take over (`registration.waiting.postMessage`). */
export const SKIP_WAITING = "SKIP_WAITING";

/** The page signs the user out: every cache the worker does not own goes. */
export const CLEAR_USER_CACHES = "CLEAR_USER_CACHES";

export interface AppServiceWorkerOptions {
	/**
	 * Build id (`version` from `$app/env`, or any string that changes with each deploy). The shell cache is named
	 * after it, so installing build N+1 and activating it leaves only the boot assets of N+1.
	 */
	version: string;
	/** The prerendered offline page, cached on install and returned when a navigation fails. @default "/offline" */
	offlineUrl?: string;
	/**
	 * A generic app document (no user data) cached on install. Offline, any navigation gets it with a 200 so a
	 * client-rendered app can paint from the JS it already has; without it the offline page answers.
	 */
	shell?: string;
	/** Boot assets cached on install (hashed JS and CSS of the entry route). One that fails to download does not abort the install. */
	precache?: readonly string[];
	/**
	 * Requests the worker never touches: the browser goes straight to the network. A string matches the
	 * start of the path (`"/api/"`), a RegExp is tested against it.
	 */
	bypass?: readonly (string | RegExp)[];
	/** Decides which same-origin GET requests are static assets, cached on first use. Default: scripts, styles, fonts, images, workers and `/_app/immutable/`. */
	isAsset?: (url: URL, request: WorkerRequest) => boolean;
	/** Ceiling of the runtime assets cache; the oldest entries go first. @default 150 */
	maxAssets?: number;
	/** Ceiling of `precache`; the rest is dropped with a warning. @default 400 */
	maxPrecache?: number;
	/** The worker global scope; `self` when omitted. Tests pass a fake. */
	worker?: WorkerScope;
}

interface Waitable {
	waitUntil(promise: Promise<unknown>): void;
}

const ASSET_DESTINATIONS = new Set(["script", "style", "font", "image", "worker"]);

const isImmutableAsset = (url: URL, request: WorkerRequest) =>
	ASSET_DESTINATIONS.has(request.destination) || url.pathname.startsWith("/_app/immutable/");

/**
 * Registers the install, activate, message and fetch handlers of an app service worker.
 *
 * - **Install** caches the offline page (required: the install fails without it), the optional shell and
 *   the boot assets (each best effort). The worker calls `skipWaiting()` only when nothing is active yet, on the
 *   first install; an update waits until the page sends `SKIP_WAITING` (see `releaseWatch`), so code never
 *   changes under an open session.
 * - **Activate** deletes the shell cache of every other build, turns navigation preload on and claims the open pages.
 * - **Navigations** go to the network first (the preloaded response where the browser has one). Offline they get the shell (200) or the offline page, never the
 *   browser error page, `/login` included.
 * - **Assets** are served cache first and cached on use, up to `maxAssets` entries.
 * - **Everything else** (API calls, other methods, other origins, `bypass`) is not touched; `createDataCache` from
 *   `@codeatlasdev/ui/offline/worker-data` serves user data offline.
 * - **`CLEAR_USER_CACHES`** deletes every cache the worker does not own. The shell and assets caches hold only
 *   static files, so a sign-out never costs the offline page.
 */
export function createAppServiceWorker(options: AppServiceWorkerOptions): void {
	const worker = options.worker ?? (self as unknown as WorkerScope);
	const offlineUrl = options.offlineUrl ?? "/offline";
	const maxAssets = options.maxAssets ?? 150;
	const maxPrecache = options.maxPrecache ?? 400;
	const isAsset = options.isAsset ?? isImmutableAsset;
	const bypass = options.bypass ?? [];
	const shellCache = `${WORKER_CACHE_PREFIX}shell-${options.version}`;
	const assetsCache = `${WORKER_CACHE_PREFIX}assets`;

	let precache = options.precache ?? [];
	if (precache.length > maxPrecache) {
		console.warn(
			`[ca-sw] precache has ${precache.length} entries; keeping the first ${maxPrecache}.`
		);
		precache = precache.slice(0, maxPrecache);
	}
	const precached = new Set(precache.map((p) => new URL(p, worker.location.origin).pathname));

	worker.addEventListener("install", (event: Waitable) => {
		event.waitUntil(
			(async () => {
				const cache = await worker.caches.open(shellCache);
				// The offline page is the one file the worker cannot work without: its failure fails the install.
				await cache.add(offlineUrl);
				const rest = [...(options.shell ? [options.shell] : []), ...precache];
				const results = await Promise.allSettled(rest.map((url) => cache.add(url)));
				results.forEach((result, i) => {
					if (result.status === "rejected") console.warn(`[ca-sw] could not precache ${rest[i]}`);
				});
				if (!worker.registration.active) await worker.skipWaiting();
			})()
		);
	});

	worker.addEventListener("activate", (event: Waitable) => {
		event.waitUntil(
			(async () => {
				const names = await worker.caches.keys();
				await Promise.all(
					names
						.filter(
							(name) => name.startsWith(`${WORKER_CACHE_PREFIX}shell-`) && name !== shellCache
						)
						.map((name) => worker.caches.delete(name))
				);
				// Best effort: without it a navigation is fetched after the worker boots.
				await worker.registration.navigationPreload?.enable().catch(() => {});
				await worker.clients.claim();
			})()
		);
	});

	worker.addEventListener("message", (event: Waitable & { data?: { type?: string } }) => {
		const type = event.data?.type;
		if (type === SKIP_WAITING) event.waitUntil(worker.skipWaiting());
		else if (type === CLEAR_USER_CACHES)
			event.waitUntil(
				worker.caches
					.keys()
					.then((names) =>
						Promise.all(
							names
								.filter((name) => !name.startsWith(WORKER_CACHE_PREFIX))
								.map((name) => worker.caches.delete(name))
						)
					)
			);
	});

	worker.addEventListener("fetch", (event: NavigationEvent) => {
		const { request } = event;
		if (request.method !== "GET") return;
		const url = new URL(request.url);
		if (url.origin !== worker.location.origin) return;
		const navigation = request.mode === "navigate";
		if (matches(bypass, url.pathname)) {
			// Preload has already asked the server: leaving it to the browser would ask twice.
			if (navigation && worker.registration.navigationPreload)
				event.respondWith(fromNetwork(worker, event));
			return;
		}
		if (navigation) {
			const offline = () => offlineAnswer(worker, shellCache, offlineUrl, options.shell);
			event.respondWith(fromNetwork(worker, event).catch(offline));
			return;
		}
		if (precached.has(url.pathname) || isAsset(url, request))
			event.respondWith(cacheFirst(worker, assetsCache, maxAssets, request));
	});
}
