import { existsSync, readFileSync } from "node:fs";
import { rules as registry } from "../lib/rules/index.ts";
import { type ForbiddenTerm, GUARD_RULES, type GuardRule } from "./ui-guard.ts";

/** `ui-guard.config.json`, read by `lint`, `check` and the MCP `check_svelte`. */
export interface GuardConfig {
	allow: string[];
	forbiddenTerms: ForbiddenTerm[];
	reloadRoutes: string[];
	/** Rules the app turns off for every file (`"rules": { "i18n-literal": "off" }`, #1888). */
	off: GuardRule[];
}

const NAME = "ui-guard.config.json";
const TERM_KEYS = new Set(["term", "use", "caseSensitive"]);
// Widening to string[] is safe: it only lets `includes` take any string.
const RULE_NAMES: readonly string[] = GUARD_RULES;
/** The id `check` prints for a guard rule (`literal-color` is `hex`), so either name turns it off (#2013). */
const BY_CHECK_ID = new Map(
	registry.flatMap((r) => (r.lint?.startsWith("guard/") ? [[r.id, r.lint.slice(6)] as const] : []))
);

function termsOf(raw: unknown): ForbiddenTerm[] {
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

function routesOf(raw: unknown): string[] {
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

/** `"rules": { "<rule>": "off" }`: the rules turned off. Only `"off"` exists today, so any other value is a typo. */
function offOf(raw: unknown): GuardRule[] {
	if (raw === undefined) return [];
	if (raw === null || typeof raw !== "object" || Array.isArray(raw))
		throw new Error(`${NAME}: rules must be an object, such as { "i18n-literal": "off" }`);
	return Object.entries(raw).map(([key, level]) => {
		const rule = RULE_NAMES.includes(key) ? key : BY_CHECK_ID.get(key);
		if (!rule)
			throw new Error(`${NAME}: rules["${key}"] is not a rule (rules: ${GUARD_RULES.join(", ")})`);
		if (level !== "off") throw new Error(`${NAME}: rules["${key}"] must be "off"`);
		return rule as GuardRule;
	});
}

/**
 * Reads `ui-guard.config.json` (an absent file is an empty config). Throws naming the file and the entry that is
 * wrong (a `forbiddenTerms` entry that is not a word or `{ term, use?, caseSensitive? }`, a `reloadRoutes` entry
 * that is not a path, a `rules` key that is not a rule), so a typo stops the run instead of checking nothing.
 */
export function loadGuardConfig(file: string): GuardConfig {
	if (!existsSync(file)) return { allow: [], forbiddenTerms: [], reloadRoutes: [], off: [] };
	const raw = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
	return {
		allow: (raw.allow as string[] | undefined) ?? [],
		forbiddenTerms: termsOf(raw.forbiddenTerms),
		reloadRoutes: routesOf(raw.reloadRoutes),
		off: offOf(raw.rules),
	};
}
