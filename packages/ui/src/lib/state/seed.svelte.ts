// ─── Instant reopen: the app opens on what the signed-in person saw last time ─
// A reopened installed app should show data on the first frame, not a splash and a spinner. The pieces:
//  - `restoreUser()` at boot: who was signed in on this device, so their cached data is read synchronously;
//  - `createSeed()`: a per-user cache of what the first screen needs (a feed's first page, counters, permissions);
//  - `seededHead()` (kit): `<html data-ca-seeded>` before the first paint, which `SplashScreen` reads to stay out;
//  - `startSession(id)` once the real session is known (another person's cache is dropped) and `endSession()` on logout.
// Data is stored with `persisted` under the user, so `clearScope("user")` and logout remove it.

import { untrack } from "svelte";
import { resetAllStores } from "./define-store.svelte.js";
import { clearScope, persisted, setPersistedUser } from "./persisted.svelte.js";
import { SEED_MAX_AGE, SEEDED_ATTRIBUTE, SESSION_KEY } from "./seed-keys.js";
import { area, assume, dropDrafts, readPointer, removeChatDrafts, tellSession } from "./storage.js";

const mark = (on: boolean) => {
	if (typeof document !== "undefined")
		document.documentElement.toggleAttribute(SEEDED_ATTRIBUTE, on);
};

/** `user` is who this device remembers from now on, `null` for nobody. */
function become(user: string | null): void {
	setPersistedUser(user);
	try {
		if (user === null) area("local")?.removeItem(SESSION_KEY);
		else area("local")?.setItem(SESSION_KEY, JSON.stringify({ u: user, at: Date.now() }));
	} catch {}
	assume(user ?? undefined);
	mark(user !== null);
}
const forgetData = (user: string | undefined) => {
	clearScope("user", user);
	dropDrafts(user);
};
/** Told outside any effect: an app that signs in from one must not depend on what the listeners read. */
const tell = (user: string | null) => untrack(() => tellSession(user));

/**
 * Boot, before the first render: the person who used the app within `maxAge`, or `null`. Their user-scoped
 * values (`persisted(..., { scope: "user" })`, `createSeed`) are readable from now on, and `<html data-ca-seeded>` is set.
 */
export function restoreUser(options: { maxAge?: number } = {}): string | null {
	const p = readPointer();
	if (p && Date.now() - p.at <= (options.maxAge ?? SEED_MAX_AGE)) {
		become(p.u);
		return p.u;
	}
	// Nobody is signed in here; the pointer stays, it says whose data is kept.
	assume();
	// What they were writing to the agent is not shown to a visitor.
	if (p) removeChatDrafts("agent:");
	mark(false);
	return null;
}

/**
 * The real session is known. When it is another person than the one this device remembered, that person's
 * cache and drafts are dropped first, so nothing of theirs is ever shown to this one.
 */
export function startSession(userId: string): void {
	const p = readPointer();
	if (p && p.u !== userId) forgetData(p.u);
	become(userId);
	tell(userId);
}

/**
 * Logout: removes this person's cache and drafts (chat and step-form ones too) and queued `createOutbox` actions,
 * forgets the device's session, puts every `defineStore` store back to its initial state. Device-scoped
 * preferences stay. The service worker's caches are separate: post `CLEAR_USER_CACHES` to it.
 */
export function endSession(): void {
	forgetData(readPointer()?.u);
	become(null);
	tell(null);
	resetAllStores();
}

export interface SeedOptions {
	/** A cached value older than this is ignored. @default 24 hours */
	maxAge?: number;
	/** At most one write per this many ms; the last one lands. @default 1500 */
	throttle?: number;
	/** Bump it when the shape of the data changes; an older cache is dropped. @default 1 */
	version?: number;
}

export interface Seed<T> {
	/** The cached value of the signed-in person, or `undefined` (none, too old, another person, no session yet; with no session a saved value stays in memory). */
	readonly value: T | undefined;
	/** The cache had a fresh value when this was created: the first frame can show it. */
	readonly seeded: boolean;
	/** Caches `data`, with the time. */
	save(data: T): void;
	/** Forgets the cached value. */
	clear(): void;
}

/**
 * A per-user cache of what a screen needs to open instantly. Render `seed.value` first, then replace it with
 * the network's answer and `save` it:
 *
 *   const feed = createSeed<Post[]>("ca:feed");
 *   let posts = $state(feed.value ?? []);
 *   const { data } = await api.feed();  posts = data;  feed.save(data);
 *
 * Save only what is safe to keep on the device: a first page, counters, permissions. It lives under the user, so
 * another person never reads it and `endSession()` removes it.
 */
export function createSeed<T>(key: string, options: SeedOptions = {}): Seed<T> {
	const maxAge = options.maxAge ?? SEED_MAX_AGE;
	const box = persisted<{ at: number; data: T } | null>(key, null, {
		scope: "user",
		version: options.version,
		throttle: options.throttle ?? 1500,
		sync: false,
		deep: false,
	});
	const fresh = () => {
		const c = box.current;
		return c && Date.now() - c.at <= maxAge ? c.data : undefined;
	};
	return {
		get value() {
			return fresh();
		},
		seeded: fresh() !== undefined,
		save(data) {
			box.current = { at: Date.now(), data };
		},
		clear() {
			box.reset();
		},
	};
}
