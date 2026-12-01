// ─── Outbox: actions taken offline, sent in order when the network is back ───────────────────────

import { storageGet, storageSet } from "../utils/local-storage.js";
import { uid } from "../utils/uid.js";

export interface OutboxItem<T> {
	id: string;
	payload: T;
	/** `queued` waits its turn, `sending` is on the wire, `failed` stopped the queue until `retry` or `discard`. */
	status: "queued" | "sending" | "failed";
	/** Sends tried so far. */
	attempts: number;
}

export interface OutboxOptions<T> {
	/** Sends one action. Reject (or throw) when it did not get through; resolve when the server has it. */
	send: (payload: T, item: OutboxItem<T>) => unknown | Promise<unknown>;
	/** `localStorage` key that keeps the queue across reloads (payloads must be JSON). Omit to keep it in memory only. */
	storageKey?: string;
	/** Whether the network is up. @default `navigator.onLine` */
	online?: () => boolean;
	/** An action went through. `result` is what `send` resolved to: swap the pending card for the real one here. */
	onSent?: (item: OutboxItem<T>, result: unknown) => void;
	/** An action failed and the queue stopped on it: keep its card with a "try again". */
	onFailed?: (item: OutboxItem<T>, error: unknown) => void;
}

export interface Outbox<T> {
	/** The queue, oldest first. Reactive. */
	readonly items: readonly OutboxItem<T>[];
	/** Actions not yet delivered (queued, sending or failed). */
	readonly pending: number;
	/** The queue is emptying right now. */
	readonly syncing: boolean;
	/** Queues an action and starts sending it when the network is up. */
	add(payload: T): OutboxItem<T>;
	/** Sends the queue in order, stopping at the first failure. Runs by itself when the network returns. */
	flush(): Promise<void>;
	/** Tries a failed action again, then the ones behind it. */
	retry(id: string): Promise<void>;
	/** Drops an action (the user gave up on it); the queue moves on. */
	discard(id: string): void;
	/** Removes the `online` listener. */
	destroy(): void;
}

/**
 * A queue of actions that must reach the server even when the user is offline or the call fails. `add()`
 * keeps the action (and `localStorage`, with `storageKey`); while the network is up it is sent at once, otherwise
 * on the `online` event, always in the order it was added. One failure stops the queue behind it, so a later
 * action never overtakes an earlier one: the failed item stays with `status: "failed"` until `retry(id)`, a new
 * `flush()` or `discard(id)`. Pair it with `<ConnectionStatus {outbox} />` and `<SendState>` on the pending card.
 */
export function createOutbox<T>(options: OutboxOptions<T>): Outbox<T> {
	const isOnline = options.online ?? (() => typeof navigator === "undefined" || navigator.onLine);
	const { storageKey } = options;
	// A send that was on the wire when the page closed may or may not have landed: it goes again, as `queued`.
	let items = $state.raw<OutboxItem<T>[]>(
		(storageKey ? storageGet<OutboxItem<T>[]>(storageKey, []) : []).map((i) => ({
			...i,
			status: i.status === "sending" ? ("queued" as const) : i.status,
		}))
	);
	let syncing = $state(false);
	let running: Promise<void> | undefined;
	let again = false;
	let destroyed = false;

	const commit = (next: OutboxItem<T>[]) => {
		items = next;
		if (storageKey) storageSet(storageKey, next);
	};
	const patch = (id: string, change: Partial<OutboxItem<T>>) =>
		commit(items.map((i) => (i.id === id ? { ...i, ...change } : i)));

	/** Whether the head of the queue can go now: the network is up and it has not already failed. */
	const ready = () => isOnline() && items.length > 0 && items[0].status !== "failed";

	async function drain() {
		syncing = true;
		try {
			// The head decides: a failed head blocks everything behind it, so order is never broken.
			while (ready()) {
				patch(items[0].id, { status: "sending", attempts: items[0].attempts + 1 });
				const sending = items[0];
				try {
					const result = await options.send(sending.payload, sending);
					commit(items.filter((i) => i.id !== sending.id));
					options.onSent?.(sending, result);
				} catch (error) {
					patch(sending.id, { status: "failed" });
					options.onFailed?.({ ...sending, status: "failed" }, error);
					break;
				}
			}
		} finally {
			syncing = false;
		}
	}

	/** One drain at a time: a call made while it runs joins it, and runs once more when it ends in case it came too late. */
	function flush(): Promise<void> {
		if (running) {
			again = true;
			return running;
		}
		running = drain().finally(() => {
			running = undefined;
			if (again && !destroyed && ready()) void flush();
			again = false;
		});
		return running;
	}

	const onOnline = () => void flush();
	if (typeof window !== "undefined") addEventListener("online", onOnline);
	if (items.length) void flush();

	return {
		get items() {
			return items;
		},
		get pending() {
			return items.length;
		},
		get syncing() {
			return syncing;
		},
		add(payload) {
			const item: OutboxItem<T> = { id: uid("outbox"), payload, status: "queued", attempts: 0 };
			commit([...items, item]);
			void flush();
			return item;
		},
		flush,
		async retry(id) {
			const failed = items.find((i) => i.id === id);
			if (failed?.status === "failed") patch(id, { status: "queued" });
			await flush();
		},
		discard(id) {
			commit(items.filter((i) => i.id !== id));
			void flush();
		},
		destroy() {
			destroyed = true;
			if (typeof window !== "undefined") removeEventListener("online", onOnline);
		},
	};
}
