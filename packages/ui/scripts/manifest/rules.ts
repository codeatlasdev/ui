/**
 * The rules registry as build output: validation (`checkRules`), `dist/rules.json` and the skill's
 * `references/rules.md`. The registry itself is `src/lib/rules`; the sources it cites are
 * `site/src/data/evidence/references.json`, so this file exists only in the monorepo build.
 */
import { REFERENCES, type Reference } from "../../../../site/src/data/evidence/references.ts";
import { rules, TOPICS } from "../../src/lib/rules/index.ts";
import type { Rule, RuleStrength } from "../../src/lib/rules/types.ts";

/** The strengths a source of this kind can back: a standard is `standard`, a platform guide `guideline`, a study `empirical`, anything else `practice`. */
export function strengthsBackedBy(kind: Reference["kind"]): readonly RuleStrength[] {
	switch (kind) {
		case "standard":
			return ["standard", "guideline", "practice"];
		case "guideline":
			return ["guideline", "practice"];
		case "peer-reviewed":
		case "review":
			return ["empirical", "practice"];
		default:
			return ["practice"];
	}
}

export interface RuleChecks {
	/** Every id a detector reports under. */
	detectors: readonly string[];
	/** Every lint rule, namespaced `tokens/<rule>`, `ast/<id>` or `guard/<rule>`. */
	lints: readonly string[];
}

/** Error messages for every problem in a registry; empty means valid. */
export function checkRules(
	list: readonly Rule[],
	refs: readonly Reference[],
	checks: RuleChecks
): string[] {
	const errors: string[] = [];
	const byRef = new Map(refs.map((r) => [r.id, r]));
	const seen = new Set<string>();
	for (const r of list) {
		const at = `rule ${r.id}`;
		if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(r.id)) errors.push(`${at}: id must be kebab-case`);
		if (seen.has(r.id)) errors.push(`${at}: duplicate id`);
		seen.add(r.id);
		for (const f of ["title", "check", "why", "fix"] as const)
			if (!r[f]?.trim()) errors.push(`${at}: ${f} is empty`);
		if (r.detector && r.id !== r.detector && !r.id.startsWith(`${r.detector}-`))
			errors.push(
				`${at}: the id of a detector rule is the detector's (${r.detector}) or starts with it`
			);
		if (r.strength === "heuristic") {
			if (r.sources.length) errors.push(`${at}: a heuristic has no sources`);
		} else if (!r.sources.length) errors.push(`${at}: ${r.strength} needs at least one source`);
		for (const id of r.sources) {
			const ref = byRef.get(id);
			if (!ref) errors.push(`${at}: unknown source ${id}`);
			else if (ref.verified.level !== "claim-read")
				errors.push(`${at}: source ${id} was not read (${ref.verified.level})`);
		}
		const known = r.sources.map((id) => byRef.get(id)).filter((x): x is Reference => !!x);
		if (r.strength !== "heuristic" && known.length === r.sources.length && known.length) {
			if (!known.some((ref) => strengthsBackedBy(ref.kind).includes(r.strength)))
				errors.push(
					`${at}: ${r.strength} is above what its sources back (${known.map((x) => `${x.id} is a ${x.kind}`).join(", ")})`
				);
		}
	}
	const detectorOf = new Set(list.flatMap((r) => (r.detector ? [r.detector] : [])));
	for (const d of checks.detectors)
		if (!detectorOf.has(d as never))
			errors.push(`detector "${d}" has no rule in the registry (src/lib/rules)`);
	const lintOf = new Set(list.flatMap((r) => (r.lint ? [r.lint] : [])));
	for (const l of checks.lints)
		if (!lintOf.has(l)) errors.push(`lint rule "${l}" has no rule in the registry (src/lib/rules)`);
	for (const r of list) {
		if (r.detector && !checks.detectors.includes(r.detector))
			errors.push(`rule ${r.id}: no detector named "${r.detector}"`);
		if (r.lint && !checks.lints.includes(r.lint))
			errors.push(`rule ${r.id}: no lint rule "${r.lint}"`);
	}
	const inTopics = TOPICS.flatMap((t) => t.rules.map((r) => r.id));
	if (list === rules) {
		for (const id of seen)
			if (inTopics.filter((x) => x === id).length !== 1)
				errors.push(`rule ${id}: must be in exactly one topic`);
	}
	return errors;
}

/** The references the registry cites, in id order. */
export function citedReferences(list: readonly Rule[] = rules): Reference[] {
	const ids = new Set(list.flatMap((r) => r.sources));
	return REFERENCES.filter((r) => ids.has(r.id)).sort((a, b) => a.id.localeCompare(b.id));
}

export interface RulesFile {
	name: string;
	version: string;
	/** What a rule's fields mean, repeated so a consumer needs nothing else. */
	about: string;
	topics: { id: string; title: string; summary: string; rules: string[] }[];
	rules: Rule[];
	sources: {
		id: string;
		authors: string;
		year: number;
		title: string;
		kind: string;
		url: string;
		verified: string;
	}[];
}

const ABOUT =
	"check: one testable sentence. why: the reason. fix: the library component, prop or token that removes it. strength: standard, guideline, empirical, practice or heuristic (a source's kind caps it; a heuristic is our own judgement, with no source). checkable: dom, static, vision or human. detector and lint name the check that reports it. Sources are ids in `sources`.";

/** `dist/rules.json`: the registry, its topics and the sources it cites. */
export function buildRules(name: string, version: string): RulesFile {
	return {
		name,
		version,
		about: ABOUT,
		topics: TOPICS.map((t) => ({
			id: t.id,
			title: t.title,
			summary: t.summary,
			rules: t.rules.map((r) => r.id),
		})),
		rules: [...rules],
		sources: citedReferences().map((r) => ({
			id: r.id,
			authors: r.authors,
			year: r.year,
			title: r.title,
			kind: r.kind,
			url: r.url,
			verified: r.verified.date,
		})),
	};
}

/** The rules of every topic as markdown: a heading per topic (`depth` hashes) and one per rule, with Check, Why and Fix. */
export function topicsMarkdown(depth: number): string[] {
	const h = "#".repeat(depth);
	const out: string[] = [];
	for (const t of TOPICS) {
		out.push(`${h} ${t.title}`, "", t.summary, "");
		for (const r of t.rules) {
			out.push(
				`${h}# \`${r.id}\`: ${r.title}`,
				"",
				`- Check: ${r.check}`,
				`- Why: ${r.why}`,
				`- Fix: ${r.fix}`,
				`- ${[
					`Strength: ${r.strength}${r.sources.length ? ` (${r.sources.join(", ")})` : ""}`,
					r.severity,
					`check by ${r.checkable}`,
					r.detector ? `detector \`${r.detector}\`` : "",
					r.lint ? `lint \`${r.lint}\`` : "",
					r.scope ? `applies: ${r.scope}` : "",
				]
					.filter(Boolean)
					.join(" · ")}`,
				""
			);
		}
	}
	return out;
}

/** `.agents/skills/codeatlas-ui/references/rules.md`: Check / Why / Fix per rule, grouped by topic. */
export function rulesMarkdown(): string {
	const out = [
		"<!-- generated by packages/ui/scripts/build-manifest.ts (bun run --cwd packages/ui manifest -- --skill) from packages/ui/src/lib/rules. Do not edit. -->",
		"# Interface rules",
		"",
		`${rules.length} rules, each a testable check with the reason and the fix in this library. A finding from a detector or a lint names its rule id; look it up here. **Strength**: \`standard\` (a normative standard), \`guideline\` (a platform guide), \`empirical\` (a study, read its scope), \`practice\` (a practitioner article or a preprint), \`heuristic\` (our own judgement, no source). **Check by**: \`dom\` (a rendered page), \`static\` (the source), \`vision\` (a screenshot), \`human\` (a person on a task). Sources are listed at the end and open on the docs page /docs/concepts/design-language/.`,
		"",
		...topicsMarkdown(2),
	];
	out.push("## Sources", "", "| Id | Source | Kind |", "|---|---|---|");
	for (const r of citedReferences())
		out.push(
			`| ${r.id} | ${`${r.authors} (${r.year}), ${r.title}`.replace(/\|/g, "\\|")} <${r.url}> | ${r.kind} |`
		);
	return `${out.join("\n")}\n`;
}
