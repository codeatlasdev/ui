// ─── App service worker ───────────────────────────────────────────────────────
// The worker bundle loads this file through `@codeatlasdev/ui/offline/worker`, so it never pulls in the package root
// (every `.svelte` component) or the page half of `./offline`: the only imports are the push half below, whose files
// import nothing else.

export { type PushPayload, resolveClickUrl } from "./push-payload.js";
export type {
	PushScope,
	PushSubscriptionRecord,
	PushWorkerApi,
	PushWorkerOptions,
} from "./push-worker.js";
export { createPushWorker } from "./push-worker.js";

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

/** The part of `Request` the worker reads. */
export interface WorkerRequest {
	url: string;
	method: string;
	mode: string;
	destination: string;
}

interface WorkerCache {
	add(url: string): Promise<void>;
	put(request: WorkerRequest, response: Response): Promise<void>;
	match(request: string | WorkerRequest): Promise<Response | undefined>;
	keys(): Promise<{ url: string }[]>;
	delete(request: { url: string }): Promise<boolean>;
}

/** The part of `ServiceWorkerGlobalScope` the worker reads, so this file needs no `lib: webworker`. */
export interface WorkerScope {
	location: { origin: string };
	registration: { active: unknown };
	skipWaiting(): Promise<void>;
	clients: { claim(): Promise<void> };
	caches: {
		open(name: string): Promise<WorkerCache>;
		keys(): Promise<string[]>;
		delete(name: string): Promise<boolean>;
		match(
			request: string | WorkerRequest,
			options?: { cacheName?: string }
		): Promise<Response | undefined>;
	};
	fetch(request: string | WorkerRequest): Promise<Response>;
	addEventListener(type: string, listener: (event: never) => void): void;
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
 * - **Activate** deletes the shell cache of every other build and claims the open pages.
 * - **Navigations** go to the network first. Offline they get the shell (200) or the offline page, never the
 *   browser error page, `/login` included.
 * - **Assets** are served cache first and cached on use, up to `maxAssets` entries.
 * - **Everything else** (API calls, other methods, other origins, `bypass`) is not touched.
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

	const bypassed = (path: string) =>
		bypass.some((rule) => (typeof rule === "string" ? path.startsWith(rule) : rule.test(path)));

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

	const offlineAnswer = async () =>
		(options.shell
			? await worker.caches.match(options.shell, { cacheName: shellCache })
			: undefined) ??
		(await worker.caches.match(offlineUrl, { cacheName: shellCache })) ??
		Response.error();

	async function cacheFirst(request: WorkerRequest): Promise<Response> {
		const hit = await worker.caches.match(request);
		if (hit) return hit;
		const response = await worker.fetch(request);
		if (response.ok) {
			const cache = await worker.caches.open(assetsCache);
			await cache.put(request, response.clone());
			const keys = await cache.keys();
			// `keys()` is in insertion order: the front is the oldest.
			for (const key of keys.slice(0, Math.max(0, keys.length - maxAssets)))
				await cache.delete(key);
		}
		return response;
	}

	worker.addEventListener(
		"fetch",
		(event: { request: WorkerRequest; respondWith(response: Promise<Response>): void }) => {
			const { request } = event;
			if (request.method !== "GET") return;
			const url = new URL(request.url);
			if (url.origin !== worker.location.origin || bypassed(url.pathname)) return;

			if (request.mode === "navigate") {
				event.respondWith(worker.fetch(request).catch(offlineAnswer));
				return;
			}
			if (precached.has(url.pathname) || isAsset(url, request))
				event.respondWith(cacheFirst(request));
		}
	);
}
