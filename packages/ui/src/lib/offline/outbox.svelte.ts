// ─── Outbox: actions taken offline, sent in order when the network is back ───────────────────────

import { sessionListeners, userKey } from "../state/storage.js";
import { storageGet, storageRemove, storageSet } from "../utils/local-storage.js";
import { uid } from "../utils/uid.js";
import { adopt, loadQueue, mine, prune, signedIn } from "./outbox-owner.js";
import type { Outbox, OutboxItem, OutboxOptions } from "./outbox-types.js";

/**
 * A queue of actions that must reach the server even when the user is offline or the call fails. `add()`
 * keeps the action (and `localStorage`, with `storageKey`); while the network is up it is sent at once, otherwise
 * on the `online` event, always in the order it was added. One failure stops the queue behind it, so a later
 * action never overtakes an earlier one: the failed item stays with `status: "failed"` until `retry(id)`, a new
 * `flush()` or `discard(id)`. Pair it with `<ConnectionStatus {outbox} />` and `<SendState>` on the pending card.
 */
export function createOutbox<T>(options: OutboxOptions<T>): Outbox<T> {
	const isOnline = options.online ?? (() => typeof navigator === "undefined" || navigator.onLine);
	const { scope } = options;
	const storageKey =
		options.storageKey && scope !== undefined
			? userKey(options.storageKey, scope)
			: options.storageKey;
	let items = $state.raw<OutboxItem<T>[]>(loadQueue<T>(storageKey));
	let syncing = $state(false);
	let running: Promise<void> | undefined;
	let again = false;
	let destroyed = false;
	let owner = scope === undefined ? signedIn() : undefined; // last seen: this page stays theirs

	const commit = (next: OutboxItem<T>[]) => {
		items = next;
		if (storageKey) storageSet(storageKey, next);
	};
	const stored = () => (storageKey ? storageGet<OutboxItem<T>[]>(storageKey, []) : items);
	// After `destroy()`, or a sign-in or out in another tab, what is stored is newer than what is held.
	const latest = () => (destroyed || (!scope && signedIn() !== owner) ? stored() : items);
	const patch = (id: string, change: Partial<OutboxItem<T>>) =>
		commit(latest().map((i) => (i.id === id ? { ...i, ...change } : i)));

	/** Drops what another person queued, then says whether the head can go now. */
	const ready = () => {
		if (destroyed) return false;
		if (scope === undefined) {
			items = prune(storageKey, items);
		} else if ((signedIn() ?? scope) !== scope) return false;
		return isOnline() && items.length > 0 && items[0].status !== "failed";
	};

	async function drain() {
		syncing = true;
		try {
			// The head decides: a failed head blocks everything behind it, so order is never broken.
			while (ready()) {
				patch(items[0].id, { status: "sending", attempts: items[0].attempts + 1 });
				const sending = items[0];
				try {
					const result = await options.send(sending.payload, sending);
					commit(latest().filter((i) => i.id !== sending.id));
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

	/** One drain at a time: a call made meanwhile joins it, and runs once more when it ends if it came too late. */
	function flush(): Promise<void> {
		if (running) {
			again = true;
			return running;
		}
		running = drain().finally(() => {
			running = undefined;
			if (again && ready()) void flush();
			again = false;
		});
		return running;
	}

	const onOnline = () => void flush();
	// `endSession()` (`null`) empties the queue; a scoped one only forgets it in memory when the person changes.
	const onSession = (user: string | null) => {
		owner = user ?? undefined;
		if (scope !== undefined) {
			if (user !== scope) items = [];
		} else commit(user === null ? [] : items.filter(mine));
	};
	if (typeof window !== "undefined") {
		addEventListener("online", onOnline);
		sessionListeners.add(onSession);
	}
	// Another person's actions leave the storage too.
	if (scope === undefined && items.length) commit(adopt(items));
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
			const held = latest();
			if (scope === undefined) owner = signedIn() ?? owner;
			if (owner !== undefined) item.owner = owner;
			commit([...held, item]);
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
		clear() {
			items = [];
			if (storageKey) storageRemove(storageKey);
		},
		destroy() {
			destroyed = true;
			sessionListeners.delete(onSession);
			if (typeof window !== "undefined") removeEventListener("online", onOnline);
		},
	};
}
