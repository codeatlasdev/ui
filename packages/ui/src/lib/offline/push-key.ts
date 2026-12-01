// No imports on purpose, like worker.ts: the page and the service worker both load it.

/** A VAPID public key (base64url, as the server prints it) as the bytes `pushManager.subscribe` takes. */
export function applicationServerKey(key: string): Uint8Array<ArrayBuffer> {
	const base64 = key
		.replace(/-/g, "+")
		.replace(/_/g, "/")
		.padEnd(Math.ceil(key.length / 4) * 4, "=");
	const raw = atob(base64);
	const bytes = new Uint8Array(raw.length);
	for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
	return bytes;
}
