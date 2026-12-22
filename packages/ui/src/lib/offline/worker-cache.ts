// ─── App service worker, its view of the worker scope and its two cache strategies (see `worker.ts`) ─────────
// Imports nothing, like every file the worker bundle loads.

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
	registration: { active: unknown; navigationPreload?: { enable(): Promise<void> } };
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

/** Keeps a good `response` in the cache `name`, which never holds more than `max` entries (the oldest go first). */
async function keep(
	worker: WorkerScope,
	name: string,
	max: number,
	request: WorkerRequest,
	response: Response
): Promise<void> {
	if (!response.ok) return;
	const cache = await worker.caches.open(name);
	await cache.put(request, response.clone());
	const keys = await cache.keys();
	// `keys()` is in insertion order: the front is the oldest.
	for (const key of keys.slice(0, Math.max(0, keys.length - max))) await cache.delete(key);
}

/** Static files: any cache first, else the network, kept in `name`. */
export async function cacheFirst(
	worker: WorkerScope,
	name: string,
	max: number,
	request: WorkerRequest
): Promise<Response> {
	const hit = await worker.caches.match(request);
	if (hit) return hit;
	const response = await worker.fetch(request);
	await keep(worker, name, max, request, response);
	return response;
}

/** User data: the network first, kept in `name`; when it fails, the last answer kept, else a network error. */
export async function networkFirst(
	worker: WorkerScope,
	name: string,
	max: number,
	request: WorkerRequest
): Promise<Response> {
	try {
		const response = await worker.fetch(request);
		await keep(worker, name, max, request, response);
		return response;
	} catch {
		return (await worker.caches.match(request, { cacheName: name })) ?? Response.error();
	}
}
