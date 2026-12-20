// ─── The data behind useDisplayOptions: the value's shape, where it is stored and how a stored entry is read ──────
// No runes: a stored entry is checked here, the reactive state lives in `display-options.svelte.ts`.

import { unwrap } from "../../state/storage.js";

export type DisplayScalar = string | boolean;
export type DisplayValue = Record<string, DisplayScalar | Record<string, boolean>>;

/** Where a preference lives. The default is `localStorage`; give a server adapter for a per-account preference. */
export interface DisplayStorage {
	get(key: string): string | null | Promise<string | null>;
	set(key: string, raw: string): void | Promise<void>;
	remove(key: string): void | Promise<void>;
}

/** How a stored entry is read: the `version`, `migrate` and `parse` of `UseDisplayOptionsConfig`. */
export interface DisplayReadOptions<V extends DisplayValue> {
	version: number;
	migrate?: (stored: unknown, from: number) => unknown;
	parse?: (raw: unknown) => V | undefined;
}

const memory = new Map<string, string>();
export const localStorageAdapter: DisplayStorage = {
	get: (k) => {
		try {
			return typeof localStorage === "undefined"
				? (memory.get(k) ?? null)
				: localStorage.getItem(k);
		} catch {
			return null;
		}
	},
	set: (k, raw) => {
		try {
			localStorage.setItem(k, raw);
		} catch {
			memory.set(k, raw);
		}
	},
	remove: (k) => {
		try {
			localStorage.removeItem(k);
		} catch {
			memory.delete(k);
		}
	},
};

/** The field-by-field check: keeps only keys of `defaults` whose type matches; chips keep only known keys. */
export function sanitizeDisplayValue<V extends DisplayValue>(raw: unknown, defaults: V): V {
	const out: DisplayValue = {};
	const from =
		raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
	for (const [k, d] of Object.entries(defaults)) {
		const v = from[k];
		if (typeof d === "object") {
			const next: Record<string, boolean> = { ...d };
			if (v && typeof v === "object" && !Array.isArray(v))
				for (const ck of Object.keys(d))
					if (typeof (v as Record<string, unknown>)[ck] === "boolean")
						next[ck] = (v as Record<string, boolean>)[ck];
			out[k] = next;
		} else out[k] = typeof v === typeof d ? (v as DisplayScalar) : d;
	}
	return out as V;
}

export function sameDisplayValue(a: DisplayValue, b: DisplayValue): boolean {
	const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
	for (const k of keys) {
		const x = a[k];
		const y = b[k];
		if (typeof x === "object" && typeof y === "object") {
			for (const ck of new Set([...Object.keys(x), ...Object.keys(y)]))
				if (x[ck] !== y[ck]) return false;
		} else if (x !== y) return false;
	}
	return true;
}

/**
 * The stored entry in the current shape, and whether `migrate` had to bring it there (then it is written back).
 * An entry that is not `{ v, value }` (the app's own JSON, or plain text) is version 0. A newer version, an older
 * one without `migrate`, or a `migrate`/`parse` that throws gives `undefined`: the defaults.
 */
export function readStored<V extends DisplayValue>(
	text: string | null,
	defaults: V,
	opts: DisplayReadOptions<V>
): { value: V; migrated: boolean } | undefined {
	const env = text === null ? undefined : unwrap(text, { field: "value", text: true });
	if (!env || env.v > opts.version) return undefined;
	const migrated = env.v < opts.version;
	if (migrated && !opts.migrate) return undefined;
	try {
		const data = migrated ? opts.migrate?.(env.data, env.v) : env.data;
		const value = opts.parse ? opts.parse(data) : sanitizeDisplayValue(data, defaults);
		return value && { value, migrated };
	} catch {
		return undefined;
	}
}
