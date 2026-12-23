// What `createEventStream` takes and gives.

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
	fetch?: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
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
