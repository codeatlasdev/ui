// ─── useDisplayOptions: a personal view preference, validated, persisted, with a "modified" flag ──────────
// A value is plain data: a string (a select or a layout), a boolean (a switch, `<id>Reverse` of a sort) or a
// `Record<string, boolean>` (the chips of one section). It is stored under `<key>` (plus the user), wrapped
// with a `version`, and checked field by field against the defaults when read, so a stale or corrupted
// entry falls back to the default instead of breaking the screen.

export type DisplayScalar = string | boolean;
export type DisplayValue = Record<string, DisplayScalar | Record<string, boolean>>;

/** Where a preference lives. The default is `localStorage`; give a server adapter for a per-account preference. */
export interface DisplayStorage {
	get(key: string): string | null | Promise<string | null>;
	set(key: string, raw: string): void | Promise<void>;
	remove(key: string): void | Promise<void>;
}

export interface UseDisplayOptionsConfig<V extends DisplayValue> {
	/** Scopes the stored value to a person: `<key>:<userId>`. */
	userId?: string;
	storage?: DisplayStorage;
	/** Bump it when the shape of the value changes: an older stored value is dropped. Default 1. */
	version?: number;
	/** Replaces the field-by-field check: return the value to use, or `undefined` for the defaults. */
	parse?: (raw: unknown) => V | undefined;
}

export interface DisplayOptionsState<V extends DisplayValue> {
	readonly value: V;
	/** The value differs from `defaults` (the view the product ships). */
	readonly modified: boolean;
	set(id: string, next: DisplayScalar | Record<string, boolean>): void;
	/** Flips one chip of a `chips` section. */
	toggle(group: string, key: string): void;
	/** Back to `defaults`, and forget the stored value. */
	reset(): void;
	/** The defaults in use now (they follow a getter, see `useDisplayOptions`). */
	readonly defaults: V;
}

const memory = new Map<string, string>();
const localStorageAdapter: DisplayStorage = {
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
 * `defaults` may be a getter, so the defaults the app saves for everyone can change while the page lives.
 * Call during component init. The stored value is read after hydration (never during server rendering),
 * so a server-rendered page and the first client render agree.
 */
export function useDisplayOptions<V extends DisplayValue>(
	key: string,
	defaultsOrGetter: V | (() => V),
	config: UseDisplayOptionsConfig<V> = {}
): DisplayOptionsState<V> {
	const getDefaults =
		typeof defaultsOrGetter === "function" ? defaultsOrGetter : () => defaultsOrGetter;
	const storage = config.storage ?? localStorageAdapter;
	const version = config.version ?? 1;
	const slot = config.userId ? `${key}:${config.userId}` : key;
	let value = $state<V>(structuredClone($state.snapshot(getDefaults()) as V));

	function read(text: string | null): V | undefined {
		if (text === null) return undefined;
		try {
			const env = JSON.parse(text) as { v?: unknown; value?: unknown };
			if (!env || env.v !== version) return undefined;
			return config.parse
				? config.parse(env.value)
				: sanitizeDisplayValue(env.value, getDefaults());
		} catch {
			return undefined;
		}
	}
	const save = () =>
		void storage.set(slot, JSON.stringify({ v: version, value: $state.snapshot(value) }));

	let loaded = false;
	$effect(() => {
		if (loaded) return;
		loaded = true;
		const apply = (text: string | null) => {
			const stored = read(text);
			if (stored) value = stored;
		};
		const got = storage.get(slot);
		if (got instanceof Promise) got.then(apply, () => {});
		else apply(got);
	});

	return {
		get value() {
			return value;
		},
		get defaults() {
			return getDefaults();
		},
		get modified() {
			return !sameDisplayValue(value, getDefaults());
		},
		set(id, next) {
			value = { ...value, [id]: next };
			save();
		},
		toggle(group, k) {
			const cur = value[group];
			if (!cur || typeof cur !== "object") return;
			value = { ...value, [group]: { ...cur, [k]: !cur[k] } };
			save();
		},
		reset() {
			value = structuredClone($state.snapshot(getDefaults()) as V);
			void storage.remove(slot);
		},
	};
}
