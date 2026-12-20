import { goto } from "$app/navigation";
import { page } from "$app/state";
import type { UrlAdapter } from "../utils/url-adapter.svelte.js";

/**
 * `useUrlState` inside SvelteKit (#1020): reads `page.url` (reactive, also on the server render) and
 * navigates with `goto`, so `load` functions see the new params. Focus and scroll stay where they are,
 * and a `replace` change replaces the history entry.
 * @example `useUrlState(schema, { adapter: kitUrl })`
 */
export const kitUrl: UrlAdapter = {
	// A copy: Kit types `page.url` read-only, and the state only reads it.
	url: () => new URL(page.url.href),
	navigate: (url, { replace }) =>
		// The peer range spans Kit 2 (`replaceState`, `keepFocus`, `noScroll`) and Kit 3 (`replace`,
		// `reset: false`); each version ignores the other's keys, so both sets go in one object.
		goto(url, {
			replace,
			reset: false,
			replaceState: replace,
			keepFocus: true,
			noScroll: true,
		} as Parameters<typeof goto>[1]),
};
