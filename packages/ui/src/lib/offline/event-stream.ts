// ─── createEventStream: a server-sent events client on fetch ─────────────────────────────────────
// `EventSource` cannot send headers and cannot read the status of a failed connection. Built on `fetch`, this
// client sends the auth header, stops on 401 and 403, honours `Retry-After` and resumes from the last event id.
// No DOM needed: a worker or a plain script can use it.

import { offline, onForeground, retryAfterMs } from "./event-stream-env.js";

export type EventStreamState =
	/** First connection in flight. */
	| "connecting"
	/** Connected and reading. */
	| "live"
	/** Dropped; a new attempt is scheduled. */
	| "reconnecting"
	/** The server asked us to wait (503 or 429 with `Retry-After`): `poll` carries the data until the next attempt. */
	| "polling"
	/** The device is offline; the next attempt waits for the network. */
	| "offline"
	/** Over: `close()`, a 204, or a refusal (401, 403). */
	| "closed";

export interface EventStreamMessage {
	/** The `event:` field; `"message"` when the server sent none. */
	event: string;
	data: string;
	/** The `id:` field, also kept as the cursor sent on the next connection. */
	id?: string;
}

export interface EventStreamError {
	/** The HTTP status of a refused connection; absent for a network failure. */
	status?: number;
	/** `true` when the client will not try again. */
	fatal: boolean;
}

export interface EventStreamOptions {
	url: string | URL;
	/** Where to resume from on the first connection. Later connections resume from the last `id:` received. */
	cursor?: string;
	/** Sent as the `Last-Event-ID` header and, with `cursorParam`, as that query parameter. @default `"Last-Event-ID"` */
	cursorParam?: string;
	/** Extra request headers (an `Authorization` token). */
	headers?: HeadersInit | (() => HeadersInit | Promise<HeadersInit>);
	/** Called for every event. */
	onEvent: (message: EventStreamMessage) => void;
	onState?: (state: EventStreamState) => void;
	onError?: (error: EventStreamError) => void;
	/**
	 * Catches up on what the stream may have missed: a version check, a refetch. Runs every `pollMs` while the
	 * stream is open, so a lost event is recovered within a minute, and once when the server asks us to wait.
	 */
	poll?: () => unknown | Promise<unknown>;
	/** @default 60_000 */
	pollMs?: number;
	/** First reconnect delay; it doubles each failed attempt up to `maxDelayMs`. @default 1000 */
	baseDelayMs?: number;
	/** @default 30_000 */
	maxDelayMs?: number;
	/** Random delay (0 to this) added to each reconnect, so a thousand clients do not return together. @default 1500 */
	jitterMs?: number;
	/** No bytes (events or `:` heartbeats) for this long means the connection is dead: reconnect. @default 45_000 */
	idleMs?: number;
	/** Statuses that end the stream for good. @default [401, 403] */
	stopOn?: readonly number[];
	/** Cookies: `"include"` sends them to another origin. @default the fetch default, `"same-origin"` */
	credentials?: RequestCredentials;
	/** @default the global `fetch` */
	fetch?: typeof fetch;
	/** @default `Math.random` */
	random?: () => number;
}

export interface EventStream {
	readonly state: EventStreamState;
	/** The id of the last event received, or the initial `cursor`. */
	readonly cursor: string | undefined;
	/** Ends the stream: aborts the request and every timer. */
	close(): void;
}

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

	const runPoll = () => {
		try {
			Promise.resolve(options.poll?.()).catch(() => {});
		} catch {
			// A failing poll must never take the stream down.
		}
	};
	const pollTimer = options.poll ? setInterval(runPoll, options.pollMs ?? 60_000) : undefined;

	function schedule(delay: number, next: EventStreamState) {
		clearTimeout(retryTimer);
		clearTimeout(idleTimer);
		setState(next);
		retryTimer = setTimeout(() => {
			retryTimer = undefined;
			void connect();
		}, delay);
	}

	function backoff(): number {
		const delay = serverRetryMs ?? Math.min(maxMs, baseMs * 2 ** attempt);
		attempt++;
		return delay + random() * jitterMs;
	}

	function drop() {
		if (closed) return;
		controller?.abort();
		if (offline()) {
			clearTimeout(retryTimer);
			clearTimeout(idleTimer);
			setState("offline");
			return;
		}
		schedule(backoff(), "reconnecting");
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
			if (!line || line.startsWith(":")) continue;
			const colon = line.indexOf(":");
			const field = colon === -1 ? line : line.slice(0, colon);
			const value = colon === -1 ? "" : line.slice(colon + 1).replace(/^ /, "");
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
					runPoll();
					return schedule(wait, "polling");
				}
				return drop();
			}

			attempt = 0;
			serverRetryMs = undefined;
			setState("live");
			const reader = response.body.getReader();
			const decoder = new TextDecoder();
			let buffer = "";
			for (;;) {
				const { done, value } = await reader.read();
				if (done) break;
				watchdog();
				buffer += decoder.decode(value, { stream: true }).replace(/\r\n?/g, "\n");
				let end = buffer.indexOf("\n\n");
				while (end !== -1) {
					dispatch(buffer.slice(0, end));
					buffer = buffer.slice(end + 2);
					end = buffer.indexOf("\n\n");
				}
			}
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
		clearTimeout(retryTimer);
		clearTimeout(idleTimer);
		clearInterval(pollTimer);
		stopWake();
		if (typeof window !== "undefined") removeEventListener("online", onOnline);
		if (typeof window !== "undefined") removeEventListener("offline", onOffline);
		setState("closed");
	}

	const onOnline = () => {
		if (closed || state === "live" || state === "connecting") return;
		attempt = 0;
		clearTimeout(retryTimer);
		void connect();
	};
	// Only a backoff is cut short: an attempt in flight has no timer, and `polling` keeps the server's delay.
	const stopWake = onForeground(() => {
		if (state !== "reconnecting" || retryTimer === undefined) return;
		attempt = 0;
		schedule(random() * jitterMs, "reconnecting");
	});
	const onOffline = () => {
		if (closed) return;
		controller?.abort();
		clearTimeout(retryTimer);
		clearTimeout(idleTimer);
		setState("offline");
	};
	if (typeof window !== "undefined") {
		addEventListener("online", onOnline);
		addEventListener("offline", onOffline);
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
