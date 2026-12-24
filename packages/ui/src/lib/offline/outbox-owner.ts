// Whose queued action it is, for a `createOutbox` without `scope`: the person `startSession` last named.

import { readPointer } from "../state/storage.js";
import type { OutboxItem } from "./outbox-types.js";

export const signedIn = (): string | undefined => readPointer()?.u;

export const mine = <T>(item: OutboxItem<T>): boolean =>
	item.owner === undefined || item.owner === signedIn();

/** A stored queue as this person may see it: an item with no owner (an older version's) becomes theirs. */
export function adopt<T>(items: OutboxItem<T>[]): OutboxItem<T>[] {
	const owner = signedIn();
	return items.map((i) => (i.owner || !owner ? i : { ...i, owner })).filter(mine);
}
