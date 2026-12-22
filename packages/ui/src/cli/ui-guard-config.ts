import { existsSync, readFileSync } from "node:fs";
import { rules as registry } from "../lib/rules/index.ts";
import { RULE_PROFILES } from "../lib/rules/profiles.ts";
import type { RuleProfile } from "../lib/rules/types.ts";
import { type ForbiddenTerm, GUARD_RULES, type GuardRule } from "./ui-guard.ts";

/** `ui-guard.config.json`, read by `lint`, `check` and the MCP `check_svelte`. */
export interface GuardConfig {
	allow: string[];
	forbiddenTerms: ForbiddenTerm[];
	reloadRoutes: string[];
	/** Rules off for every file: the app's (`"rules": { "i18n-literal": "off" }`, #1888) and those outside its profile. */
	off: GuardRule[];
	/** What kind of app this is (#1797): `web` (default) or `native`, a desktop or embedded window. */
	profile: RuleProfile;
	/** `"stopAudit": true`: the stop hook audits the changed routes in a browser (#1810). Opt-in, default false (#2122). */
	stopAudit: boolean;
	/** `"scale": { "font-size": [11, 12, 13] }`: the px each property may set; `px` reports the rest, in any profile (#1797). */
	scale: Record<string, number[]>;
	/** `"breakpoints": [768, 1025]`: the widths this app's layout changes at, besides the library's (#2231). */
	breakpoints: number[];
	/** `"motion": { "maxDurationMs": 1200 }`: how long its transitions and finite animations may last (#2231). */
	motion: { maxDurationMs?: number };
}

export const PROFILES: readonly RuleProfile[] = ["web", "native"];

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

/** `"profile"` (or `--profile`): one of `PROFILES`, `web` when absent. */
function profileOf(raw: unknown, from: string): RuleProfile {
	if (raw === undefined) return "web";
	if (!PROFILES.includes(raw as RuleProfile))
		throw new Error(
			`${from} must be ${PROFILES.map((p) => `"${p}"`).join(" or ")}, not ${JSON.stringify(raw)}`
		);
	return raw as RuleProfile;
}

/** The guard rules whose registry entry does not hold in `profile`. */
const outside = (profile: RuleProfile): GuardRule[] =>
	registry.flatMap((r) =>
		r.lint?.startsWith("guard/") && RULE_PROFILES[r.id] && !RULE_PROFILES[r.id].includes(profile)
			? [r.lint.slice(6) as GuardRule]
			: []
	);

const positive = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n > 0;

/** `"breakpoints"`: a list of px, each the first width of a layout. */
function breakpointsOf(raw: unknown = []): number[] {
	if (!Array.isArray(raw) || !raw.every(positive))
		throw new Error(`${NAME}: breakpoints must be a list of px numbers, such as [768, 1025]`);
	return raw;
}

/** `"motion"`: only `maxDurationMs` exists, so any other key is a typo. */
function motionOf(raw: unknown = {}): GuardConfig["motion"] {
	const { maxDurationMs, ...rest } = Object(raw) as Record<string, unknown>;
	const ok = maxDurationMs === undefined || positive(maxDurationMs);
	if (raw !== Object(raw) || !ok || Object.keys(rest).length)
		throw new Error(`${NAME}: motion must be such as { "maxDurationMs": 1200 }`);
	return raw as GuardConfig["motion"];
}

/**
 * Reads `ui-guard.config.json` (an absent file is an empty config); `profile` (`--profile`) wins over the file's.
 * Throws naming the file and the entry that is wrong (a `forbiddenTerms` entry that is not a word or
 * `{ term, use?, caseSensitive? }`, a `reloadRoutes` entry that is not a path, a `rules` key that is not a rule, an
 * unknown `profile`), so a typo stops the run instead of checking nothing.
 */
export function loadGuardConfig(file: string, profile?: string): GuardConfig {
	const raw = existsSync(file)
		? (JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>)
		: {};
	const kind = profile
		? profileOf(profile, "--profile")
		: profileOf(raw.profile, `${NAME}: profile`);
	if (raw.stopAudit !== undefined && typeof raw.stopAudit !== "boolean")
		throw new Error(`${NAME}: stopAudit must be true or false`);
	const scale = (raw.scale ?? {}) as Record<string, unknown>;
	if (
		typeof scale !== "object" ||
		Object.values(scale).some((v) => !Array.isArray(v) || v.some((n) => !Number.isFinite(n)))
	)
		throw new Error(
			`${NAME}: scale must map a CSS property to px numbers, such as { "font-size": [11, 12, 13] }`
		);
	// A declared scale keeps `px` on in the native profile: the values on it pass, the rest are reported.
	const kept = Object.keys(scale).length ? ["px"] : [];
	return {
		allow: (raw.allow as string[] | undefined) ?? [],
		forbiddenTerms: termsOf(raw.forbiddenTerms),
		reloadRoutes: routesOf(raw.reloadRoutes),
		off: [...new Set([...offOf(raw.rules), ...outside(kind).filter((r) => !kept.includes(r))])],
		profile: kind,
		stopAudit: raw.stopAudit === true,
		scale: scale as Record<string, number[]>,
		breakpoints: breakpointsOf(raw.breakpoints),
		motion: motionOf(raw.motion),
	};
}

/** The line `lint` and `check` print, so a gate never hides a rule silently (#1888, #1797). */
export const offNote = ({ off, profile }: Pick<GuardConfig, "off" | "profile">): string =>
	`off: ${off.join(", ")} (rules in ui-guard.config.json${profile === "web" ? "" : ` and the ${profile} profile`})`;
