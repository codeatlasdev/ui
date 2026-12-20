// ─── useDisplayOptions: a personal view preference, validated, persisted, with a "modified" flag ──────────
// A value is plain data: a string (a select or a layout), a boolean (a switch, `<id>Reverse` of a sort) or a
// `Record<string, boolean>` (the chips of one section). It is stored under `<key>` (plus the user), wrapped
// with a `version`, and checked field by field against the defaults when read, so a stale or corrupted
// entry falls back to the default instead of breaking the screen.

import {
	type DisplayScalar,
	type DisplayStorage,
	type DisplayValue,
	localStorageAdapter,
	readStored,
	sameDisplayValue,
} from "./display-value.js";

/** The value types are part of the hook's API: the package root exports them from here. */
export type { DisplayScalar, DisplayStorage, DisplayValue };

export interface UseDisplayOptionsConfig<V extends DisplayValue> {
	/** Scopes the stored value to a person: `<key>:<userId>`. */
	userId?: string;
	storage?: DisplayStorage;
	/** Bump it when the shape of the value changes: an older value is dropped unless `migrate` reads it. Default 1. */
	version?: number;
	/**
	 * Turns what an older version stored into the current shape; the result then goes through `parse` (or the
	 * field-by-field check) and is written back once as the current version. `from` is the stored `version`, or 0
	 * for a value in another format under the same key (your app's own JSON, or plain text), so a preference the
	 * app kept before adopting the hook survives. Throwing gives the defaults.
	 */
	migrate?: (stored: unknown, from: number) => unknown;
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

	const save = () =>
		void storage.set(slot, JSON.stringify({ v: version, value: $state.snapshot(value) }));

	let loaded = false;
	$effect(() => {
		if (loaded) return;
		loaded = true;
		const apply = (text: string | null) => {
			const stored = readStored(text, getDefaults(), { ...config, version });
			if (!stored) return;
			value = stored.value;
			if (stored.migrated) save();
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
