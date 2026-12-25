// Plumbing of `persisted()`: the storage areas, the `{ v, data }` envelope and the user-scoped key names.
// No runes, no DOM at import time: the server imports it.

import { CHAT_DRAFT_PREFIX, SESSION_KEY, STEP_DRAFT_PREFIX } from "./seed-keys.js";

export type StorageKind = "local" | "session";

/** Joins a key and the user it belongs to. `clearScope` finds user data by this suffix. */
export const USER_MARK = "@u:";

export const userKey = (key: string, userId: string) => `${key}${USER_MARK}${userId}`;

/** The user id inside a user-scoped storage key, or `undefined` for a device key. */
export const userOf = (storageKey: string): string | undefined => {
	const at = storageKey.lastIndexOf(USER_MARK);
	return at < 0 ? undefined : storageKey.slice(at + USER_MARK.length);
};

/** The `Storage`, or `null` on the server and where it is blocked (Safari with cookies off throws on the getter). */
export function area(kind: StorageKind): Storage | null {
	try {
		return (kind === "local" ? globalThis.localStorage : globalThis.sessionStorage) ?? null;
	} catch {
		return null;
	}
}

export interface Envelope {
	v: number;
	data: unknown;
}

const isEnvelope = (x: unknown, field: string): x is Record<string, unknown> & { v: number } =>
	!!x &&
	typeof x === "object" &&
	typeof (x as Envelope).v === "number" &&
	field in (x as object) &&
	Object.keys(x).length === 2;

export interface UnwrapOptions {
	/** The property that holds the data in the envelope. @default "data" */
	field?: string;
	/**
	 * Text that is not JSON is version 0 holding the text (an app's own `setItem("view", "grid")`), for a reader
	 * whose `migrate` output is always checked. Off, it is `undefined`. @default false
	 */
	text?: boolean;
}

/** What `raw` says: the version it was written at and its data. A value without the envelope is version 0. */
export function unwrap(
	raw: string,
	{ field = "data", text = false }: UnwrapOptions = {}
): Envelope | undefined {
	let parsed: unknown;
	try {
		parsed = JSON.parse(raw);
	} catch {
		return text ? { v: 0, data: raw } : undefined;
	}
	return isEnvelope(parsed, field) ? { v: parsed.v, data: parsed[field] } : { v: 0, data: parsed };
}

export const wrap = (version: number, data: unknown): string =>
	JSON.stringify({ v: version, data: data ?? null });

export interface SessionPointer {
	u: string;
	at: number;
}

/** The pointer of a page whose storage is blocked. */
let here: SessionPointer | null | undefined;

/** Remembers who is signed in on this device, `null` for nobody. */
export function writePointer(p: SessionPointer | null): void {
	here = p;
	const store = area("local");
	try {
		if (p) store?.setItem(SESSION_KEY, JSON.stringify(p));
		else store?.removeItem(SESSION_KEY);
	} catch {}
}

/** Who `startSession` last said is signed in on this device; `null` after `endSession` or without sessions. */
export function readPointer(): SessionPointer | null {
	try {
		const store = area("local");
		// Nothing stored is `null`, which parses to `null`.
		const p = store
			? (JSON.parse(store.getItem(SESSION_KEY) as string) as SessionPointer | null)
			: here;
		return typeof p?.u === "string" && p.at >= 0 ? p : null;
	} catch {
		return null;
	}
}

/** Who is signed in, `undefined` without sessions. `at` is 0 when `restoreUser` found the session too old. */
export const signedIn = (): string | undefined => {
	const p = readPointer();
	return p?.at ? p.u : undefined;
};

/** `key` for the person signed in; `key` itself without sessions. */
export const personKey = (key: string): string => {
	const user = signedIn();
	return user === undefined ? key : userKey(key, user);
};

/** Told who is signed in after `startSession` and `endSession` (`null`): for queues that live in memory. */
export const sessionListeners = new Set<(user: string | null) => void>();

/** Removes every `localStorage` key that starts with `prefix`. */
function removeKeys(prefix: string): void {
	try {
		// Blocked storage is `null`: reading it throws, and there is nothing to remove.
		const store = area("local") as Storage;
		for (const key of Object.keys(store)) if (key.startsWith(prefix)) store.removeItem(key);
	} catch {}
}

let draftClears = 0;
/**
 * Changes when the chat drafts are cleared and when another person, or nobody, is signed in (in another tab
 * too): an open composer writes only what was typed since.
 */
export const draftStamp = (): string => `${draftClears}:${readPointer()?.u}`;

export function removeChatDrafts(): void {
	draftClears++;
	removeKeys(CHAT_DRAFT_PREFIX);
}

/** Chat drafts are not per person; step-form drafts are per `scope`, of which `user`'s and unscoped go. */
export function dropDrafts(user: string | undefined): void {
	removeChatDrafts();
	if (user === undefined) return removeKeys(`${STEP_DRAFT_PREFIX}:`);
	removeKeys(`${STEP_DRAFT_PREFIX}::`);
	removeKeys(`${STEP_DRAFT_PREFIX}:${encodeURIComponent(user)}:`);
}

export const tellSession = (user: string | null): void => {
	for (const listener of sessionListeners) listener(user);
};
