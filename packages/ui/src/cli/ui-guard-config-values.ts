// The keys of `ui-guard.config.json` that hold the app's own values: each reader throws naming the key and the shape it takes.
import type { ForbiddenTerm } from "./ui-guard.ts";

export const NAME = "ui-guard.config.json";
const TERM_KEYS = new Set(["term", "use", "caseSensitive"]);

export function termsOf(raw: unknown): ForbiddenTerm[] {
	const terms = raw ?? [];
	if (!Array.isArray(terms)) throw new Error(`${NAME}: forbiddenTerms must be an array`);
	terms.forEach((t, i) => {
		const ok =
			typeof t === "string"
				? t.trim() !== ""
				: t !== null &&
					typeof t === "object" &&
					typeof t.term === "string" &&
					t.term.trim() !== "" &&
					(t.use === undefined || typeof t.use === "string") &&
					(t.caseSensitive === undefined || typeof t.caseSensitive === "boolean") &&
					Object.keys(t).every((k) => TERM_KEYS.has(k));
		if (!ok)
			throw new Error(
				`${NAME}: forbiddenTerms[${i}] must be a word or { "term": "word", "use"?: "replacement", "caseSensitive"?: true }`
			);
	});
	return terms;
}

export function routesOf(raw: unknown): string[] {
	const routes = raw ?? [];
	if (!Array.isArray(routes)) throw new Error(`${NAME}: reloadRoutes must be an array`);
	routes.forEach((r, i) => {
		if (typeof r !== "string" || !/^\/(?!\/)/.test(r))
			throw new Error(
				`${NAME}: reloadRoutes[${i}] must be a path of the app, such as "/logout" or "/auth/*"`
			);
	});
	return routes;
}

const positive = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n > 0;

/** `"breakpoints"`: a list of px, each the first width of a layout. */
export function breakpointsOf(raw: unknown = []): number[] {
	if (!Array.isArray(raw) || !raw.every(positive))
		throw new Error(`${NAME}: breakpoints must be a list of px numbers, such as [768, 1025]`);
	return raw;
}

export interface MotionBudget {
	maxDurationMs?: number;
}

/** `"motion"`: only `maxDurationMs` exists, so any other key is a typo. */
export function motionOf(raw: unknown = {}): MotionBudget {
	const { maxDurationMs, ...rest } = Object(raw) as Record<string, unknown>;
	const ok = maxDurationMs === undefined || positive(maxDurationMs);
	if (raw !== Object(raw) || !ok || Object.keys(rest).length)
		throw new Error(`${NAME}: motion must be such as { "maxDurationMs": 1200 }`);
	return raw as MotionBudget;
}
