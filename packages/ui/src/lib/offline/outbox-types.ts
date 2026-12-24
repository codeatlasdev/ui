// The public shapes of `createOutbox` (`outbox.svelte.ts`).

export interface OutboxItem<T> {
	id: string;
	payload: T;
	/** `queued` waits its turn, `sending` is on the wire, `failed` stopped the queue until `retry` or `discard`. */
	status: "queued" | "sending" | "failed";
	/** Sends tried so far. */
	attempts: number;
	/** Who was signed in (`startSession`) when it was queued, without `scope`: it is never sent for another. */
	owner?: string;
}

export interface OutboxOptions<T> {
	/** Sends one action. Reject (or throw) when it did not get through; resolve when the server has it. */
	send: (payload: T, item: OutboxItem<T>) => unknown | Promise<unknown>;
	/** `localStorage` key that keeps the queue across reloads (payloads must be JSON). Omit to keep it in memory only. */
	storageKey?: string;
	/**
	 * The signed-in user's id: the queue is stored under it, so another person never reads or sends it. Without
	 * it, actions are dropped by `endSession()` and `startSession()` of another person; an app that calls neither
	 * must `clear()` and `destroy()` on sign-out.
	 */
	scope?: string;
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
	/** Drops every action and the stored queue: sign-out. */
	clear(): void;
	/** Removes the listeners; nothing is sent afterwards. */
	destroy(): void;
}
