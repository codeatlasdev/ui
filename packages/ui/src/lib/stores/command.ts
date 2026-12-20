import { untrack } from "svelte";

/**
 * A store method that changes state, not one that reads it (#1478, #1880). Apps call these inside an
 * `$effect` (a toast on mount, a host theme synced into `colorScheme`); a method that read the `$state`
 * it rewrites would make that effect depend on it and loop (`effect_update_depth_exceeded`). Wrap every
 * store command with this; getters stay plain so markup still tracks them.
 */
export const command =
	<A extends unknown[], R>(fn: (...args: A) => R) =>
	(...args: A): R =>
		untrack(() => fn(...args));
