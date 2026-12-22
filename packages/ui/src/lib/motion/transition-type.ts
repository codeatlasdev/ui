import type { Routes } from "../utils/routes.js";

/**
 * Which way a navigation goes, from the route registry (`defineRoutes`): `tab` between two tab roots' trees,
 * else `push` to a descendant and `pop` to an ancestor; unrelated screens go by their depth.
 *
 *   viewTransition(update, { types: [transitionType(routes, from, to)] })
 */
export function transitionType(
	routes: Pick<Routes, "trail" | "tabRoot">,
	from: string,
	to: string
): "push" | "pop" | "tab" {
	const tabFrom = routes.tabRoot(from);
	const tabTo = routes.tabRoot(to);
	if (tabFrom && tabTo && tabFrom !== tabTo) return "tab";
	const before = routes.trail(from);
	const after = routes.trail(to);
	const holds = (trail: typeof before, path?: string) => trail.some((step) => step.path === path);
	if (holds(after, before.at(-1)?.path)) return "push";
	if (holds(before, after.at(-1)?.path)) return "pop";
	return after.length < before.length ? "pop" : "push";
}
