// ─── App service worker, how it answers a navigation (see `worker.ts`) ──
// Imports only types, like every file the worker bundle loads.

import type { WorkerRequest, WorkerScope } from "./worker-cache.js";

export interface NavigationEvent {
	request: WorkerRequest;
	/** The response navigation preload fetched while the worker booted; `undefined` when it is off. */
	preloadResponse?: Promise<Response | undefined>;
	respondWith(response: Promise<Response>): void;
}

/** The preloaded response, else a fetch: one network request either way. */
export const fromNetwork = async (worker: WorkerScope, event: NavigationEvent): Promise<Response> =>
	(await event.preloadResponse) ?? worker.fetch(event.request);

/** What a navigation gets offline: the shell, else the offline page. */
export async function offlineAnswer(
	worker: WorkerScope,
	cacheName: string,
	offlineUrl: string,
	shell?: string
): Promise<Response> {
	return (
		(shell ? await worker.caches.match(shell, { cacheName }) : undefined) ??
		(await worker.caches.match(offlineUrl, { cacheName })) ??
		Response.error()
	);
}
