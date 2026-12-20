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
