// What `useUrlState` returns (split from url-state.svelte.ts).

import type { UrlSchema, UrlValues } from "./url-state-codec.js";

export interface UrlState<S extends UrlSchema> {
	/**
	 * The values as the URL says, reactive. Back, forward, a reload and a shared link restore them. The
	 * object changes only when one of the schema's params does, so an effect reading it skips other navigations.
	 */
	readonly values: UrlValues<S>;
	/**
	 * Change some values. Calls in the same tick become one navigation; a default leaves the URL.
	 * `replace` replaces the history entry whatever the params say (a correction, not a step to go back to).
	 */
	set(patch: Partial<UrlValues<S>>, options?: { replace?: boolean }): void;
	/**
	 * A text field's value (`<TextField bind:value={state.field("q").value}>`): kept locally, so no
	 * keystroke is lost while the URL follows; it takes the URL's value again on back or forward.
	 */
	field<K extends keyof S & string>(key: K): { value: UrlValues<S>[K] };
}
