// ─── persisted(): reactive state that survives a reload ──────────────────────
// One primitive for what the app remembers: a version and a migration, a scope per user, sync between tabs.
// The value is cached in `$state` (storage is read once, when it hydrates), and written as `{ v, data }`.

import { area, type StorageKind, unwrap, userKey, userOf, wrap } from "./storage.js";

/** The part of a Standard Schema (https://standardschema.dev) `persisted` needs: a synchronous `validate`. */
export interface PersistedSchema<T> {
	"~standard": {
		validate(
			value: unknown
		): { value: T; issues?: undefined } | { issues: readonly unknown[] } | Promise<unknown>;
	};
}

export interface PersistedOptions<T> {
	/** Bump it when the shape of the value changes. A value stored without a version is version 0. @default 1 */
	version?: number;
	/** Turns what an older version stored into the current shape. Without it an older value is dropped. */
	migrate?: (stored: unknown, from: number) => T;
	/** Rejects a stored value that is not a `T` (the default is used instead): a function, or a Standard Schema. */
	validate?: ((value: unknown) => boolean) | PersistedSchema<T>;
	/** `session` lasts for the tab. @default "local" */
	storage?: StorageKind;
	/**
	 * `device` is shared by everyone who uses this browser. `user` is kept under the key plus the signed-in user
	 * (`setPersistedUser`) and removed by `clearScope`: use it for drafts and anything personal. With no user set
	 * the value lives in memory only. @default "device"
	 */
	scope?: "device" | "user";
	/**
	 * How another tab's change arrives: `storage` is the browser's `storage` event, `broadcast` a BroadcastChannel
	 * (falls back to `storage` where it is missing). `false` ignores other tabs. Only `local` storage is shared
	 * between tabs. @default "storage"
	 */
	sync?: "storage" | "broadcast" | false;
	/** At most one write per this many ms (the last value always lands, and on `pagehide`). @default 0, every tick */
	throttle?: number;
	/**
	 * `false` keeps the value as a plain object (`$state.raw`) and `current` returns it as it is: assign to change it.
	 * For a large value that is replaced as a whole (a cached list). @default true
	 */
	deep?: boolean;
	/**
	 * Read the stored value in the next microtask instead of at once. Use it on a page rendered by the server so the
	 * first client render still matches the HTML; `hydrated` says when the stored value is in. @default false
	 */
	defer?: boolean;
}

export interface Persisted<T> {
	/** The value, reactive. Assign it, or change it in place (`prefs.current.density = "compact"`). */
	current: T;
	/** The stored value has been read. False on the server, and with `scope: "user"` while there is no user. */
	readonly hydrated: boolean;
	/** The default again, and the stored value forgotten (here and in other tabs). */
	reset(): void;
	/** Writes a change that is still waiting (a `throttle`) now. */
	flush(): void;
	/** Stops listening to storage and other tabs. A module-level value never needs it. */
	destroy(): void;
}

const isBrowser = () => typeof window !== "undefined" && typeof document !== "undefined";
const isObject = (v: unknown): v is object => typeof v === "object" && v !== null;
const clone = <T>(v: T): T => (isObject(v) ? structuredClone(v) : v);

let user: string | null = null;

/** What the registries and listeners need of an instance, whatever its value type. */
interface Peer {
	kind: StorageKind;
	sync: "storage" | "broadcast" | false;
	bind(): void;
	receive(raw: string | null): void;
	flush(): void;
}

/** Every live instance by storage key (client only). */
const live = new Map<string, Set<Peer>>();
const rebindable = new Set<Peer>();

/**
 * The signed-in user, for `scope: "user"`. Call it when the session is known (and with `null` on logout):
 * every user-scoped value shows that user's stored data, never the previous user's.
 */
export function setPersistedUser(id: string | null): void {
	if (!isBrowser()) return;
	user = id;
	for (const p of [...rebindable]) p.bind();
}

/**
 * Removes the stored values of a scope, and empties the ones that are live. Call it on logout:
 * `clearScope("user", userId)` for one user's data, `clearScope("user")` for everyone's (a shared device).
 * Device-scoped values are not touched.
 */
export function clearScope(scope: "user", userId?: string): void {
	if (scope !== "user" || !isBrowser()) return;
	const mine = (key: string) => {
		const owner = userOf(key);
		return owner !== undefined && (userId === undefined || owner === userId);
	};
	for (const kind of ["local", "session"] as const) {
		const store = area(kind);
		try {
			if (store)
				for (const key of Array.from({ length: store.length }, (_, i) => store.key(i) as string))
					if (mine(key)) store.removeItem(key);
		} catch {}
	}
	// A value changed a moment ago may not be stored yet: empty what is live, and drop its pending write.
	for (const [key, set] of live) if (mine(key)) for (const p of set) p.receive(null);
}

let channel: BroadcastChannel | undefined;
/** Documents that already have the listeners. Keyed by document: a test registers a new DOM per file on the same global. */
const wired = new WeakSet<object>();

function listen() {
	if (wired.has(document)) return;
	wired.add(document);
	window.addEventListener("storage", (e) => {
		for (const [key, set] of live)
			for (const p of set)
				if (
					p.sync === "storage" &&
					area(p.kind) === e.storageArea &&
					(e.key === null || e.key === key)
				)
					p.receive(e.key === null ? null : e.newValue);
	});
	const flushAll = () => {
		for (const set of live.values()) for (const p of set) p.flush();
	};
	window.addEventListener("pagehide", flushAll);
	document.addEventListener(
		"visibilitychange",
		() => document.visibilityState === "hidden" && flushAll()
	);
}

function broadcast(): BroadcastChannel | undefined {
	if (channel || typeof BroadcastChannel === "undefined") return channel;
	channel = new BroadcastChannel("ca:persisted");
	channel.onmessage = (e: MessageEvent<{ k: string; raw: string | null }>) => {
		for (const p of live.get(e.data.k) ?? []) if (p.sync === "broadcast") p.receive(e.data.raw);
	};
	return channel;
}

class Impl<T> implements Persisted<T> {
	#deepValue = $state<T>() as T;
	#rawValue = $state.raw<T>() as T;
	#deep: boolean;
	#hydrated = $state(false);
	#defaults: T;
	#key: string;
	#opts: PersistedOptions<T>;
	#version: number;
	#last: string | null = null;
	#dirty = false;
	#scheduled = false;
	#timer: ReturnType<typeof setTimeout> | undefined;
	#written = 0;
	#views = new WeakMap<object, object>();
	kind: StorageKind;
	sync: "storage" | "broadcast" | false;
	storageKey: string | null = null;

	constructor(key: string, defaults: T, opts: PersistedOptions<T>) {
		this.#key = key;
		this.#defaults = defaults;
		this.#opts = opts;
		this.#version = opts.version ?? 1;
		this.kind = opts.storage ?? "local";
		const sync = opts.sync === undefined ? "storage" : opts.sync;
		this.sync =
			this.kind === "session" || sync === false
				? false
				: sync === "broadcast" && typeof BroadcastChannel !== "undefined"
					? "broadcast"
					: "storage";
		this.#deep = opts.deep !== false;
		this.#value = clone(defaults);
		if (!isBrowser()) return;
		if (this.#opts.scope === "user") rebindable.add(this);
		listen();
		if (this.sync === "broadcast") broadcast();
		if (opts.defer) queueMicrotask(() => this.bind());
		else this.bind();
	}

	get #value(): T {
		return this.#deep ? this.#deepValue : this.#rawValue;
	}

	set #value(next: T) {
		if (this.#deep) this.#deepValue = next;
		else this.#rawValue = next;
	}

	/** (Re)resolves the storage key, for the current user, and reads it. */
	bind(): void {
		this.#unregister();
		this.#cancel();
		this.#dirty = false;
		this.storageKey =
			this.#opts.scope === "user" ? (user === null ? null : userKey(this.#key, user)) : this.#key;
		if (this.storageKey === null) {
			this.#value = clone(this.#defaults);
			this.#last = null;
			this.#hydrated = false;
			return;
		}
		const set = live.get(this.storageKey) ?? new Set();
		set.add(this);
		live.set(this.storageKey, set);
		this.#hydrated = true;
		this.#last = this.#apply(this.#read());
	}

	#read(): string | null {
		try {
			return area(this.kind)?.getItem(this.storageKey as string) ?? null;
		} catch {
			return null;
		}
	}

	/**
	 * Puts what `raw` says into the value (the default when there is nothing usable) and returns what storage
	 * holds now: `raw`, or the migrated value it was rewritten as.
	 */
	#apply(raw: string | null): string | null {
		const parsed = raw === null ? undefined : this.#decode(raw);
		this.#value = parsed ? parsed.value : clone(this.#defaults);
		if (!parsed?.migrated) return raw;
		const migrated = wrap(this.#version, $state.snapshot(this.#value));
		this.#store(migrated);
		return migrated;
	}

	#decode(raw: string): { value: T; migrated: boolean } | undefined {
		const env = unwrap(raw);
		if (!env || env.v > this.#version) return undefined;
		let data = env.data;
		let migrated = false;
		if (env.v < this.#version) {
			if (!this.#opts.migrate) return undefined;
			try {
				data = this.#opts.migrate(data, env.v);
			} catch {
				return undefined;
			}
			migrated = true;
		}
		const v = this.#opts.validate;
		if (typeof v === "function") {
			try {
				if (!v(data)) return undefined;
			} catch {
				return undefined;
			}
		} else if (v) {
			try {
				const result = v["~standard"].validate(data);
				if (result instanceof Promise || (result as { issues?: unknown }).issues) return undefined;
				data = (result as { value: unknown }).value;
			} catch {
				return undefined;
			}
		}
		return { value: data as T, migrated };
	}

	/** Another instance, tab or `clearScope` changed the key: take it. Never written back. */
	receive(raw: string | null): void {
		if (raw === this.#last && !this.#dirty) return;
		this.#cancel();
		this.#dirty = false;
		this.#last = this.#apply(raw);
	}

	get current(): T {
		if (!isBrowser()) return clone(this.#defaults);
		return this.#deep ? this.#view(this.#value) : this.#value;
	}

	set current(next: T) {
		if (!isBrowser()) return;
		this.#value = next;
		this.#queue();
	}

	get hydrated(): boolean {
		return this.#hydrated;
	}

	/** A view of a state object that notices writes: `prefs.current.cols.push(x)` is stored. */
	#view<V>(v: V): V {
		if (!isObject(v)) return v;
		let view = this.#views.get(v);
		if (!view) {
			const noted = (done: boolean) => {
				if (done) this.#queue();
				return done;
			};
			view = new Proxy(v, {
				get: (t, p) => this.#view(Reflect.get(t, p, t)),
				set: (t, p, val) => noted(Reflect.set(t, p, val, t)),
				deleteProperty: (t, p) => noted(Reflect.deleteProperty(t, p)),
				defineProperty: (t, p, d) => noted(Reflect.defineProperty(t, p, d)),
			});
			this.#views.set(v, view);
		}
		return view as V;
	}

	#queue(): void {
		if (this.storageKey === null) return;
		this.#dirty = true;
		if (this.#scheduled) return;
		this.#scheduled = true;
		const wait = (this.#opts.throttle ?? 0) - (Date.now() - this.#written);
		if (wait > 0) this.#timer = setTimeout(() => this.#run(), wait);
		else queueMicrotask(() => this.#run());
	}

	#run(): void {
		this.#scheduled = false;
		this.#timer = undefined;
		this.flush();
	}

	#cancel(): void {
		clearTimeout(this.#timer);
		this.#timer = undefined;
		this.#scheduled = false;
	}

	flush(): void {
		if (!this.#dirty || this.storageKey === null) return;
		this.#cancel();
		this.#dirty = false;
		const raw = wrap(this.#version, $state.snapshot(this.#value));
		if (raw === this.#last) return;
		this.#last = raw;
		this.#written = Date.now();
		this.#store(raw);
		this.#tell(raw);
	}

	/** Writes `raw` (or removes the key); a full or blocked storage keeps the value in memory. */
	#store(raw: string | null): void {
		try {
			const store = area(this.kind);
			if (raw === null) store?.removeItem(this.storageKey as string);
			else store?.setItem(this.storageKey as string, raw);
		} catch {}
	}

	/** Tells the other instances of this key in the page, and the other tabs. */
	#tell(raw: string | null): void {
		for (const p of live.get(this.storageKey as string) ?? []) if (p !== this) p.receive(raw);
		if (this.sync === "broadcast") channel?.postMessage({ k: this.storageKey, raw });
	}

	reset(): void {
		if (!isBrowser()) return;
		this.#cancel();
		this.#dirty = false;
		this.#value = clone(this.#defaults);
		if (this.storageKey === null) return;
		this.#last = null;
		this.#store(null);
		this.#tell(null);
	}

	#unregister(): void {
		if (this.storageKey === null) return;
		const set = live.get(this.storageKey);
		set?.delete(this);
		if (set?.size === 0) live.delete(this.storageKey);
	}

	destroy(): void {
		this.#cancel();
		this.#unregister();
		rebindable.delete(this);
		this.storageKey = null;
	}
}

/**
 * State that survives a reload. Reading it never touches storage after it hydrates; writing it (assign
 * `current`, or change it in place) stores `{ v, data }`. Keep the value plain data (it is cloned and JSON).
 *
 *   const prefs = persisted("ca:table:orders", { density: "comfortable", cols: [] as string[] }, {
 *     version: 2, migrate: (old, from) => ({ ...(old as object), cols: [] }),
 *   });
 *   prefs.current.density = "compact";
 *
 * On the server `current` is the default and nothing is read or written. A page rendered by the server should
 * pass `defer: true`, so the first client render matches the HTML.
 */
export function persisted<T>(
	key: string,
	defaults: T,
	options: PersistedOptions<T> = {}
): Persisted<T> {
	return new Impl(key, defaults, options);
}
