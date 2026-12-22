// No imports on purpose, like worker.ts: the page and the service worker both load it.

/** A VAPID public key (base64url, as the server prints it) as the bytes `pushManager.subscribe` takes. */
export function applicationServerKey(key: string): Uint8Array<ArrayBuffer> {
	// `atob` takes it unpadded.
	return Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
}
