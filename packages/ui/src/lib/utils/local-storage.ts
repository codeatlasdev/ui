// ─── localStorage helpers ─────────────────────────────────────────────────────
// Every helper is a no-op (or returns the fallback) on the server and where storage is blocked
// (Safari with cookies off throws on the `localStorage` getter itself, a full quota on `setItem`).

/** Reads and JSON-parses `key`; returns `fallback` on the server, when storage is blocked, when missing or when parsing fails. */
export function storageGet<T>(key: string, fallback: T): T {
	try {
		const raw = localStorage.getItem(key);
		return raw !== null ? (JSON.parse(raw) as T) : fallback;
	} catch {
		return fallback;
	}
}

/** JSON-stringifies `value` into `localStorage[key]`; no-op on the server and where storage is blocked. */
export function storageSet<T>(key: string, value: T): void {
	try {
		localStorage.setItem(key, JSON.stringify(value));
	} catch {
		// Blocked or full: the value lives in memory until the page unloads.
	}
}

/** Removes `key` from `localStorage`; no-op on the server and where storage is blocked. */
export function storageRemove(key: string): void {
	try {
		localStorage.removeItem(key);
	} catch {
		// Blocked: nothing was stored.
	}
}
