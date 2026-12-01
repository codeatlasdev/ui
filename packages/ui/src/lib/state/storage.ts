// Plumbing of `persisted()`: the storage areas, the `{ v, data }` envelope and the user-scoped key names.
// No runes, no DOM at import time: the server imports it.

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

const isEnvelope = (x: unknown): x is Envelope =>
	!!x &&
	typeof x === "object" &&
	typeof (x as Envelope).v === "number" &&
	"data" in (x as object) &&
	Object.keys(x).length === 2;

/** What `raw` says: the version it was written at and its data. A value without the envelope is version 0. */
export function unwrap(raw: string): Envelope | undefined {
	try {
		const parsed: unknown = JSON.parse(raw);
		return isEnvelope(parsed) ? parsed : { v: 0, data: parsed };
	} catch {
		return undefined;
	}
}

export const wrap = (version: number, data: unknown): string =>
	JSON.stringify({ v: version, data: data ?? null });
