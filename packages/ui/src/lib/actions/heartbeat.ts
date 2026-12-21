import { attachable } from "./attachable.js";

export interface HeartbeatOptions {
	/** Where each beat is POSTed. */
	url: string;
	/** Time between beats, in ms. Default 30000. */
	intervalMs?: number;
	/** Send nothing while the tab is hidden (a beat goes out as soon as it shows again). Default true. */
	pauseHidden?: boolean;
	/** A beat failed (network error or a non-2xx answer). The next one is still sent. */
	onerror?: (error: unknown) => void;
}

/**
 * heartbeat: tells the server this person is here. Put it on any element that lives as long as the
 * session (the app shell, the root layout): it POSTs `url` at once and every `intervalMs`, with
 * `keepalive`, never two at a time. A hidden tab sends nothing (zero requests however long it stays
 * hidden); showing it beats again at once.
 * @example `<div {@attach heartbeat({ url: "/api/presence/ping", intervalMs: 30_000 })}>…</div>`
 */
export const heartbeat = /* @__PURE__ */ attachable<Element, HeartbeatOptions>((_node, options) => {
	let opts = options;
	let timer: ReturnType<typeof setInterval> | undefined;
	let inflight = false;

	const paused = () => opts.pauseHidden !== false && document.visibilityState === "hidden";

	async function beat() {
		if (inflight) return;
		inflight = true;
		try {
			const res = await fetch(opts.url, {
				method: "POST",
				keepalive: true,
				credentials: "same-origin",
			});
			if (!res.ok) throw new Error(`heartbeat ${res.status}`);
		} catch (error) {
			opts.onerror?.(error);
		} finally {
			inflight = false;
		}
	}

	/** (Re)starts the clock; a hidden tab only stops it. */
	function restart() {
		clearInterval(timer);
		timer = undefined;
		if (paused()) return;
		void beat();
		timer = setInterval(() => void beat(), opts.intervalMs ?? 30_000);
	}

	document.addEventListener("visibilitychange", restart);
	restart();

	return {
		update(next) {
			opts = next;
			restart();
		},
		destroy() {
			clearInterval(timer);
			document.removeEventListener("visibilitychange", restart);
		},
	};
});
