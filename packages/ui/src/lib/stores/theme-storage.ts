// The theme's localStorage entries (`ca-scheme`, `ca-preset`, `ca-style`, `ca-runtime-tokens`). Keys and
// validation must stay in sync with the init script (`integrations/head/theme-script.ts`).

const hasDOM = typeof document !== "undefined";

/**
 * Stored value if it is one of `ok`, else `fallback`. Invalid entries are removed. The server never reads it: Node 25+
 * defines `localStorage` and warns on the first access without `--localstorage-file`.
 */
export function readStorage<T>(key: string, ok: readonly T[], fallback: T): T {
	if (!hasDOM) return fallback;
	try {
		const raw = localStorage.getItem(key);
		if (raw === null) return fallback;
		const v = JSON.parse(raw) as T;
		if (ok.includes(v)) return v;
		localStorage.removeItem(key);
	} catch {}
	return fallback;
}

/** Private mode / quota errors must never break a theme switch. */
export function writeStorage(key: string, value: unknown): void {
	if (!hasDOM) return;
	try {
		localStorage.setItem(key, JSON.stringify(value));
	} catch {}
}
