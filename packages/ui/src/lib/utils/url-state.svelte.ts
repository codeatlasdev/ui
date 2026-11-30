import { untrack } from "svelte";
import { readUrlState, type UrlSchema, type UrlValues, writeUrlState } from "./url-state-codec.js";

/** Where the URL lives and how it changes. `historyUrl` (default) or `kitUrl` from `@codeatlasdev/ui/kit`. */
export interface UrlAdapter {
	/** The current URL; reactive (a read inside `$derived` follows navigation). */
	url(): URL;
	/** Go to `url`, adding a history entry or replacing the current one. */
	navigate(url: URL, opts: { replace: boolean }): void | Promise<unknown>;
}

/** Bumped on every navigation this module sees, so a read inside `$derived` re-runs. */
let version = $state(0);
let listening = false;
/**
 * The browser's History API: `pushState`/`replaceState`, back and forward through `popstate`. The
 * URL is always read from `location`, so a `replaceState` by someone else is never shadowed by a copy.
 */
export const historyUrl: UrlAdapter = {
	url() {
		if (typeof location === "undefined") return new URL("http://localhost/");
		if (!listening) {
			listening = true;
			addEventListener("popstate", () => version++);
		}
		void version;
		return new URL(location.href);
	},
	navigate(url, { replace }) {
		history[replace ? "replaceState" : "pushState"](history.state, "", url);
		version++;
	},
};

export interface UrlState<S extends UrlSchema> {
	/** The values as the URL says, reactive. Back, forward, a reload and a shared link restore them. */
	readonly values: UrlValues<S>;
	/** Change some values. Calls in the same tick become one navigation; a default leaves the URL. */
	set(patch: Partial<UrlValues<S>>): void;
	/**
	 * A text field's value (`<TextField bind:value={state.field("q").value}>`): kept locally, so no
	 * keystroke is lost while the URL follows; it takes the URL's value again on back or forward.
	 */
	field<K extends keyof S & string>(key: K): { value: UrlValues<S>[K] };
}

/**
 * Screen state in the URL (#1020): filter, search, sort, tab, page, the item open in a drawer.
 * `const s = useUrlState({ f: urlParam.choice("f", ["all", "mine"], "all"), q: urlParam.text("q") })`.
 * Call it during component init.
 */
export function useUrlState<S extends UrlSchema>(
	schema: S,
	opts: { adapter?: UrlAdapter } = {}
): UrlState<S> {
	const adapter = opts.adapter ?? historyUrl;
	const values = $derived(readUrlState(schema, adapter.url().searchParams));
	let pending: Partial<UrlValues<S>> = {};
	let queued = false;
	/** Local text of `field()` and the value last written for it, to spot a change from outside. */
	const local = $state<Partial<Record<keyof S, unknown>>>({});
	const written: Partial<Record<keyof S, unknown>> = {};

	// Back, forward or another writer moved a param away from what a field last wrote: follow it.
	$effect(() => {
		const now = values;
		untrack(() => {
			for (const key of Object.keys(local) as (keyof S)[])
				if (now[key] !== written[key]) delete local[key];
		});
	});

	function set(patch: Partial<UrlValues<S>>) {
		pending = { ...pending, ...patch };
		if (queued) return;
		queued = true;
		// One navigation per tick: two navigations in a row would race each other.
		queueMicrotask(() => {
			queued = false;
			const change = pending;
			pending = {};
			const url = new URL(adapter.url());
			const next = writeUrlState(schema, url.searchParams, change);
			if (!next.changed) return;
			url.search = next.params.toString();
			void adapter.navigate(url, { replace: next.replace });
		});
	}

	return {
		get values() {
			return values;
		},
		set,
		field(key) {
			return {
				get value() {
					return (key in local ? local[key] : values[key]) as UrlValues<S>[typeof key];
				},
				set value(v) {
					local[key] = v;
					written[key] = v;
					set({ [key]: v } as Partial<UrlValues<S>>);
				},
			};
		},
	};
}
