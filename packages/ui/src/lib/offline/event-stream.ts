// ─── createEventStream: a server-sent events client on fetch ─────────────────────────────────────
// `EventSource` cannot send headers and cannot read the status of a failed connection. Built on `fetch`, this
// client sends the auth header, stops on 401 and 403, honours `Retry-After` and resumes from the last event id.
// No DOM needed: a worker or a plain script can use it.

import { offline, onForeground, readBlocks, retryAfterMs } from "./event-stream-env.js";
import type {
	EventStream,
	EventStreamError,
	EventStreamOptions,
	EventStreamState,
} from "./event-stream-types.js";

export type * from "./event-stream-types.js";

/**
 * Opens a server-sent events stream and keeps it open.
 *
 * - A dropped connection reconnects after 1 s, 2 s, 4 s, up to 30 s (plus jitter), resuming from the last event
 *   id. A server `retry:` field sets the next delay.
 * - A connection that goes quiet for `idleMs` is dropped and reopened.
 * - 401 and 403 (`stopOn`) end the stream for good; so does a 204.
 * - 503 or 429 with `Retry-After`: it waits that long and runs `poll` meanwhile.
 * - Offline, it waits for the `online` event instead of burning attempts.
 * - Waiting to reconnect, it does so at once when the page comes back to the foreground.
 * - `poll` also runs every `pollMs` while open, so a lost event is recovered within a minute.
 */
export function createEventStream(options: EventStreamOptions): EventStream {
	const doFetch = options.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
	const random = options.random ?? Math.random;
	const baseMs = options.baseDelayMs ?? 1000;
	const maxMs = options.maxDelayMs ?? 30_000;
	const jitterMs = options.jitterMs ?? 1500;
	const idleMs = options.idleMs ?? 45_000;
	const stopOn = options.stopOn ?? [401, 403];
	const cursorName = options.cursorParam;

	let state: EventStreamState = "connecting";
	let cursor = options.cursor;
	let attempt = 0;
	let serverRetryMs: number | undefined;
	let controller: AbortController | undefined;
	let retryTimer: ReturnType<typeof setTimeout> | undefined;
	let idleTimer: ReturnType<typeof setTimeout> | undefined;
	let closed = false;

	const setState = (next: EventStreamState) => {
		if (state === next) return;
		state = next;
		options.onState?.(next);
	};

	const runPoll = async () => {
		try {
			await options.poll?.();
		} catch {
			// A failing poll must never take the stream down.
		}
	};
	const pollTimer = options.poll
		? setInterval(() => void runPoll(), options.pollMs ?? 60_000)
		: undefined;

	/** Moves to a state with nothing scheduled. */
	function rest(next: EventStreamState) {
		clearTimeout(retryTimer);
		clearTimeout(idleTimer);
		setState(next);
	}

	function schedule(delay: number, next: EventStreamState) {
		rest(next);
		retryTimer = setTimeout(() => {
			retryTimer = undefined;
			void connect();
		}, delay);
	}

	function backoff(): number {
		const delay = Math.min(maxMs, baseMs * 2 ** attempt++);
		return (serverRetryMs ?? delay) + random() * jitterMs;
	}

	function drop() {
		if (closed) return;
		controller?.abort();
		if (offline()) rest("offline");
		else schedule(backoff(), "reconnecting");
	}

	function finish(error?: EventStreamError) {
		if (error) options.onError?.(error);
		close();
	}

	function dispatch(block: string) {
		let event = "message";
		let id: string | undefined;
		const data: string[] = [];
		for (const line of block.split("\n")) {
			// A comment (`: ping`) has no field name.
			const [, field, value = ""] = /^([^:]*)(?:: ?(.*))?$/s.exec(line) ?? [];
			if (field === "data") data.push(value);
			else if (field === "event") event = value || "message";
			else if (field === "id") id = value;
			else if (field === "retry" && /^\d+$/.test(value)) serverRetryMs = Number(value);
		}
		if (id !== undefined) cursor = id;
		if (data.length) options.onEvent({ event, data: data.join("\n"), id });
	}

	async function connect() {
		if (closed) return;
		if (offline()) {
			setState("offline");
			return;
		}
		if (state !== "reconnecting" && state !== "polling") setState("connecting");
		const ctrl = new AbortController();
		controller = ctrl;
		const watchdog = () => {
			clearTimeout(idleTimer);
			idleTimer = setTimeout(() => {
				if (controller === ctrl) drop();
			}, idleMs);
		};
		try {
			const url = new URL(
				String(options.url),
				typeof location === "undefined" ? undefined : location.href
			);
			const headers = new Headers(
				typeof options.headers === "function" ? await options.headers() : options.headers
			);
			headers.set("accept", "text/event-stream");
			if (cursor !== undefined) {
				if (cursorName) url.searchParams.set(cursorName, cursor);
				else headers.set("last-event-id", cursor);
			}
			watchdog();
			const response = await doFetch(url, {
				headers,
				signal: ctrl.signal,
				cache: "no-store",
				credentials: options.credentials,
			});
			if (closed || controller !== ctrl) return;

			if (response.status === 204) return finish();
			if (!response.ok || !response.body) {
				if (stopOn.includes(response.status))
					return finish({ status: response.status, fatal: true });
				options.onError?.({ status: response.status, fatal: false });
				const wait = retryAfterMs(response.headers.get("retry-after"));
				if ((response.status === 503 || response.status === 429) && wait !== undefined) {
					clearTimeout(idleTimer);
					void runPoll();
					return schedule(wait, "polling");
				}
				return drop();
			}

			attempt = 0;
			serverRetryMs = undefined;
			setState("live");
			await readBlocks(response.body, dispatch, watchdog);
			if (controller === ctrl) drop();
		} catch {
			// An abort comes from `drop` or `close`, which already decided what happens next.
			if (!closed && controller === ctrl && !ctrl.signal.aborted) {
				options.onError?.({ fatal: false });
				drop();
			}
		}
	}

	function close() {
		if (closed) return;
		closed = true;
		controller?.abort();
		clearInterval(pollTimer);
		listening.abort();
		rest("closed");
	}

	const onOnline = () => {
		if (state === "live" || state === "connecting") return;
		attempt = 0;
		clearTimeout(retryTimer);
		void connect();
	};
	// Only a backoff is cut short: an attempt in flight has no timer, and `polling` keeps the server's delay.
	const listening = new AbortController();
	onForeground(() => {
		if (state !== "reconnecting" || retryTimer === undefined) return;
		attempt = 0;
		schedule(random() * jitterMs, "reconnecting");
	}, listening);
	if (typeof window !== "undefined") {
		addEventListener("online", onOnline, listening);
		addEventListener(
			"offline",
			() => {
				controller?.abort();
				rest("offline");
			},
			listening
		);
	}

	void connect();

	return {
		get state() {
			return state;
		},
		get cursor() {
			return cursor;
		},
		close,
	};
}
