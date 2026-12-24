// ─── Push, page half: a notification click handed to the app's router ──

import { localPath } from "../utils/local-path.js";

/**
 * Takes the notification clicks of `createPushWorker({ click: "message" })`: `navigate` gets the path the worker
 * resolved (query and hash included) and the page is not reloaded, so what the user was doing stays. It answers the
 * worker; a page that does not is navigated by it after 2 s. Call it once at the app root. Returns the function
 * that stops it; on the server it does nothing.
 */
export function followPushClicks(navigate: (url: string) => unknown): () => void {
	const container = typeof navigator === "undefined" ? undefined : navigator.serviceWorker;
	if (!container) return () => {};
	const onMessage = (event: MessageEvent) => {
		if (event.data?.type !== "navigate") return;
		event.ports[0]?.postMessage("ok");
		const url = new URL(event.data.url, location.origin);
		void navigate(localPath(url));
	};
	container.addEventListener("message", onMessage);
	// Messages are queued until the page asks for them (or finishes loading).
	container.startMessages();
	return () => container.removeEventListener("message", onMessage);
}
