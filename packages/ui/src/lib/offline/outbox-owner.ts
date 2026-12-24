// Whose queued action it is, for a `createOutbox` without `scope`: the person `startSession` last named.

import { readPointer } from "../state/storage.js";
import { storageGet, storageSet } from "../utils/local-storage.js";
import type { OutboxItem } from "./outbox-types.js";

export const signedIn = (): string | undefined => readPointer()?.u;

export const mine = <T>(item: OutboxItem<T>): boolean =>
	item.owner === undefined || item.owner === signedIn();

/** A stored queue as this person may see it: an item with no owner (an older version's) becomes theirs. */
export function adopt<T>(items: OutboxItem<T>[]): OutboxItem<T>[] {
	const owner = signedIn();
	return items.map((i) => (i.owner || !owner ? i : { ...i, owner })).filter(mine);
}

/** The queue as it was stored. A send cut off by the page closing may or may not have landed: it goes again. */
export const loadQueue = <T>(key: string | undefined): OutboxItem<T>[] =>
	(key ? storageGet<OutboxItem<T>[]>(key, []) : []).map((i) => ({
		...i,
		status: i.status === "sending" ? ("queued" as const) : i.status,
	}));

/** `items` without another person's, which leave the storage too. This tab takes nothing from it: theirs has its own. */
export function prune<T>(key: string | undefined, items: OutboxItem<T>[]): OutboxItem<T>[] {
	if (items.every(mine)) return items;
	if (key) storageSet(key, storageGet<OutboxItem<T>[]>(key, []).filter(mine));
	return items.filter(mine);
}
