import { storageGet, storageSet } from "../utils/local-storage.js";

/** What `InstallPrompt` reports through `onevent`, one per step of the install funnel. */
export interface InstallEvent {
	/**
	 * `shown`: the banner appeared (once per mount). `accepted` / `dismissed`: the answer in the
	 * browser's install dialog. `later`: Not now or the close button. `never`: Don't show again.
	 * `installed`: the browser fired `appinstalled`. `standalone-open`: the installed app was opened
	 * (once per browser session).
	 */
	type: "shown" | "accepted" | "dismissed" | "later" | "never" | "installed" | "standalone-open";
}

export interface InstallRulesOptions {
	/** Milliseconds on the page before the prompt may show. @default 45000 */
	dwellMs?: number;
	/** Visits (browser sessions) before the prompt may show, unless a value moment came first. @default 2 */
	sessions?: number;
	/** Days Not now hides the prompt. @default 7 */
	snoozeDays?: number;
	/** Days after the app was installed before the prompt may come back (it may have been uninstalled). @default 30 */
	reinstallDays?: number;
	/** `localStorage` key of the state. @default "ca-install-rules" */
	storageKey?: string;
	/** Epoch milliseconds. @default Date.now */
	now?: () => number;
	/** Milliseconds since the page loaded. @default performance.now */
	elapsed?: () => number;
}

export interface InstallRules {
	/**
	 * Milliseconds until the prompt may show: `0` now, a positive wait for the rest of the dwell time,
	 * `null` while something blocks it (too few sessions and no value moment, snoozed, never, or just
	 * installed). A `null` can turn into a number when `valueMoment()` runs: `subscribe` to hear it.
	 */
	wait(): number | null;
	/** The user did something that proves the app is worth keeping (saved, bought, finished a task): opens the prompt before the session count does. Remembered. */
	valueMoment(): void;
	/** Not now: hides the prompt for `snoozeDays`. */
	snooze(): void;
	/** Don't show again: permanent. */
	never(): void;
	/** The app was installed: hides the prompt for `reinstallDays`. */
	installed(): void;
	/** Runs `fn` when the state changes; returns the unsubscribe. */
	subscribe(fn: () => void): () => void;
}

interface State {
	sessions: number;
	value: boolean;
	snoozedUntil: number;
	never: boolean;
	installedAt: number;
}

const DAY = 86_400_000;

/**
 * `true` the first time `key` is asked in this browser session (tab), `false` after. Where session
 * storage is blocked every ask is a first.
 */
export function oncePerSession(key: string): boolean {
	try {
		if (sessionStorage.getItem(key) !== null) return false;
		sessionStorage.setItem(key, "1");
	} catch {
		// Blocked: nothing to remember it with.
	}
	return true;
}

/**
 * When `InstallPrompt` may ask, kept in `localStorage`: never in the first `dwellMs` of a page, only
 * from the `sessions`-th visit or after a `valueMoment()`, Not now hides it for `snoozeDays`, Don't
 * show again for good, and an installed app is not asked again for `reinstallDays`. Creating it
 * counts the visit, once per browser session. Pass it as `rules`:
 * `<InstallPrompt rules={installRules({ dwellMs: 45_000, sessions: 2 })} />`.
 */
export function installRules(o: InstallRulesOptions = {}): InstallRules {
	const {
		dwellMs = 45_000,
		sessions = 2,
		snoozeDays = 7,
		reinstallDays = 30,
		storageKey = "ca-install-rules",
	} = o;
	const now = o.now ?? Date.now;
	const elapsed = o.elapsed ?? (() => (typeof performance === "undefined" ? 0 : performance.now()));
	const listeners = new Set<() => void>();

	const read = (): State => ({
		sessions: 0,
		value: false,
		snoozedUntil: 0,
		never: false,
		installedAt: 0,
		...storageGet<Partial<State>>(storageKey, {}),
	});
	const update = (patch: (s: State) => Partial<State>) => {
		const s = read();
		storageSet(storageKey, { ...s, ...patch(s) });
		for (const fn of listeners) fn();
	};

	if (oncePerSession(`${storageKey}:session`))
		storageSet(storageKey, { ...read(), sessions: read().sessions + 1 });

	return {
		wait() {
			const s = read();
			const t = now();
			if (s.never) return null;
			if (s.installedAt && t < s.installedAt + reinstallDays * DAY) return null;
			if (s.snoozedUntil > t) return null;
			if (s.sessions < sessions && !s.value) return null;
			return Math.max(0, dwellMs - elapsed());
		},
		valueMoment: () => update(() => ({ value: true })),
		snooze: () => update(() => ({ snoozedUntil: now() + snoozeDays * DAY })),
		never: () => update(() => ({ never: true })),
		installed: () => update(() => ({ installedAt: now() })),
		subscribe(fn) {
			listeners.add(fn);
			return () => listeners.delete(fn);
		},
	};
}
