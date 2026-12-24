// Sends what waited when the network comes back, and returns a `destroy` that stops listening.
import type { Runtime } from "./context.js";
import { flush } from "./queue.js";

export function listenOnline(rt: Runtime, destroy: () => void): () => void {
	if (typeof window === "undefined") return destroy;
	const online = () => flush(rt);
	window.addEventListener("online", online);
	return () => {
		window.removeEventListener("online", online);
		destroy();
	};
}
