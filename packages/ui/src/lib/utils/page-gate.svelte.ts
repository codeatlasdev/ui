// When a list asks for its next page: the one retry policy of the lists that load pages (#2816).

import { untrack } from "svelte";
import { devWarn } from "./dev-warn.js";
import type { PageSource } from "./page-source.js";

const NONE = Symbol("none");

/**
 * - By itself a list asks once; it asks again when the page changed `edge`.
 * - A call that leaves `edge` as it was (it failed, or brought no rows) is repeated only after the reader leaves
 *   the end and comes back (`rearm`) or presses the button (`load`). No app can loop.
 * - `loadError`, or a rejected promise from `onloadmore`, stops it until `load`.
 */
export function pageGate(name: string, get: () => PageSource) {
	let asked = $state.raw<unknown>(NONE);
	/** `edge` at the call whose promise rejected. */
	let rejected = $state.raw<unknown>(NONE);
	let pending = $state(false);
	let last: unknown = NONE;

	const busy = () => get().loadingMore || pending;
	const failed = () => !!get().loadError || rejected === get().edge;

	function load() {
		untrack(() => {
			const { edge, loadError, onloadmore } = get();
			if (!onloadmore || busy()) return;
			if (last === edge && !loadError)
				devWarn(
					`page-gate:${name}`,
					`${name}: \`onloadmore\` ran twice with the same items at the end. When a page fails, pass \`loadError\` or return a promise that rejects.`
				);
			asked = last = edge;
			rejected = NONE;
			let result: unknown;
			try {
				result = onloadmore();
			} catch (error) {
				result = Promise.reject(error);
			}
			if (typeof (result as PromiseLike<unknown> | undefined)?.then !== "function") return;
			pending = true;
			(result as PromiseLike<unknown>).then(
				() => (pending = false),
				() => {
					pending = false;
					rejected = edge;
				}
			);
		});
	}

	return {
		load,
		/** The end is in view: ask, unless this page was asked for already or the last call failed. */
		auto() {
			untrack(() => {
				if (!get().hasMore) asked = NONE;
				else if (!failed() && asked !== get().edge) load();
			});
		},
		/** The end left the view: reaching it again may ask again. */
		rearm() {
			untrack(() => {
				if (!busy() && asked !== NONE) asked = NONE;
			});
		},
		get pending() {
			return pending;
		},
		get failed() {
			return get().hasMore && !busy() && failed();
		},
		/** A call ended with nothing new: only the reader can ask again. */
		get stalled() {
			return get().hasMore && !busy() && asked === get().edge;
		},
	};
}
