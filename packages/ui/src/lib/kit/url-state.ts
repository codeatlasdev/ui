import { goto } from "$app/navigation";
import { page } from "$app/state";
import type { UrlAdapter } from "../utils/url-adapter.svelte.js";
import { gotoOptions } from "./goto-options.js";

/**
 * `useUrlState` inside SvelteKit (#1020): reads `page.url` (reactive, also on the server render) and
 * navigates with `goto`, so `load` functions see the new params. Focus and scroll stay where they are,
 * and a `replace` change replaces the history entry.
 * @example `useUrlState(schema, { adapter: kitUrl })`
 */
export const kitUrl: UrlAdapter = {
	// A copy: Kit types `page.url` read-only, and the state only reads it.
	url: () => new URL(page.url.href),
	navigate: (url, { replace }) => goto(url, gotoOptions({ replace, stay: true })),
};
