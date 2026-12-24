import { untrack } from "svelte";
import { devWarn } from "../utils/dev-warn.js";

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

/**
 * A command that does nothing on the server, where a module store is one per process and anything a request puts
 * in it shows in the next visitor's page. `answer` is what the caller gets there.
 */
export const clientCommand = <A extends unknown[], R>(
	fn: (...args: A) => R,
	answer?: (...args: A) => R
) =>
	command((...args: A): R =>
		typeof document === "undefined" ? (answer?.(...args) as R) : fn(...args)
	);

/** True on the server, with a development warning: for a method that must hold nothing of a request there. */
export function ignoredOnServer(what: string): boolean {
	if (typeof document !== "undefined") return false;
	devWarn(
		`${what}-server`,
		`${what} was ignored on the server, where every request shares the store. Call it on the client (onMount, an action's \`use:enhance\`).`
	);
	return true;
}
