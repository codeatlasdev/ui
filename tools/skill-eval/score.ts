import type { Defect, Finding, ReviewScore, Task } from "./types.ts";

// Scoring of one run from detector output (`codeatlas-ui check` and `audit`), never from a model's opinion
// of its own work (ADR 0004 §2). Pure functions: the harness tests them without an agent or a browser.

/** The ids a component draws on every load (`#tf-k3j2h1a`, `#menu-7xf6pq6-trigger`) are not part of where an element is. */
const stableSelector = (selector = "") => selector.replace(/#([a-z]+)-[a-z0-9]{6,8}\b/g, "#$1-*");

/** A static finding is one defect per place (file, line, text); an audit finding is one per rule, route and element. */
const staticKey = (f: Finding) => `${f.rule}|${f.where}|${f.line ?? ""}|${f.measured}`;
const auditKey = (f: Finding) => `${f.rule}|${f.where}|${stableSelector(f.selector)}`;

/**
 * Where a defect lives, loosely: the rule and the file or route, counted. An agent that restructures the markup
 * changes every selector and moves every line, and that must not make the seeded defects "new": a finding is
 * introduced only when the screen has more of its rule in that place than the seeded one had.
 */
const fingerprint = (f: Finding) => `${f.rule}|${f.where}`;

/**
 * An audit finding repeats at every width and scheme it appears in, and the random ids of a component differ
 * on each visit: the elements of one place are the most any single visit saw.
 */
export function distinctFindings(findings: Finding[]): Finding[] {
	const rows = new Map<string, Finding>();
	const places = new Map<string, Map<string, Finding[]>>();
	for (const f of findings) {
		if (f.source === "check") {
			if (!rows.has(staticKey(f))) rows.set(staticKey(f), f);
			continue;
		}
		const place = places.get(auditKey(f)) ?? new Map<string, Finding[]>();
		const visit = `${f.viewport ?? ""}|${f.scheme ?? ""}`;
		place.set(visit, [...(place.get(visit) ?? []), f]);
		places.set(auditKey(f), place);
	}
	const out = [...rows.values()];
	for (const place of places.values()) {
		let best: Finding[] = [];
		for (const visit of place.values()) if (visit.length > best.length) best = visit;
		out.push(...best);
	}
	return out;
}

export function countSeverity(findings: Finding[]): { errors: number; warns: number } {
	let errors = 0;
	let warns = 0;
	for (const f of findings) f.severity === "error" ? errors++ : warns++;
	return { errors, warns };
}

export function byRule(findings: Finding[]): Record<string, { error: number; warn: number }> {
	const out: Record<string, { error: number; warn: number }> = {};
	for (const f of findings) {
		out[f.rule] ??= { error: 0, warn: 0 };
		out[f.rule][f.severity] += 1;
	}
	return out;
}

/** A finding is the planted defect when it has its rule and, where the defect names them, its file (suffix), route and text. */
export function matchesDefect(defect: Defect, f: Finding): boolean {
	if (f.rule !== defect.rule) return false;
	if (defect.file && !(f.source === "check" && f.where.endsWith(defect.file))) return false;
	if (defect.route && !(f.source === "audit" && f.where === defect.route)) return false;
	if (defect.contains && !f.measured.includes(defect.contains)) return false;
	return true;
}

/** Defects of the key that no finding of the seeded screen matches: the key is wrong, not the agent. */
export const unmatchedDefects = (key: Defect[], seeded: Finding[]): string[] =>
	key.filter((d) => !seeded.some((f) => matchesDefect(d, f))).map((d) => d.id);

/** Defects fixed (no matching finding left) and findings the run added to the seeded screen's own. */
export function scoreReview(key: Defect[], seeded: Finding[], after: Finding[]): ReviewScore {
	const fixed = key.filter((d) => !after.some((f) => matchesDefect(d, f))).map((d) => d.id);
	const remaining = key.filter((d) => !fixed.includes(d.id)).map((d) => d.id);
	const had = new Map<string, number>();
	for (const f of seeded) had.set(fingerprint(f), (had.get(fingerprint(f)) ?? 0) + 1);
	const introduced: Finding[] = [];
	for (const f of after) {
		const left = had.get(fingerprint(f)) ?? 0;
		if (left > 0) had.set(fingerprint(f), left - 1);
		else introduced.push(f);
	}
	const { errors, warns } = countSeverity(introduced);
	return {
		total: key.length,
		fixed,
		remaining,
		introduced,
		introducedErrors: errors,
		introducedWarns: warns,
		recall: key.length ? fixed.length / key.length : 1,
	};
}

/**
 * One number per run for the paired difference: 0 when the screen did not render; a build starts at 100 and
 * falls with its findings, an error weighing five warnings (`100 / (1 + (5 e + w) / 20)`: no floor that hides
 * 23 errors from 69); a review is its recall (0..100) discounted the same way by what it introduced.
 */
export function runScore(i: {
	rendered: boolean;
	errors: number;
	warns: number;
	review?: ReviewScore;
}): number {
	if (!i.rendered) return 0;
	const base = i.review ? 100 * i.review.recall : 100;
	const e = i.review ? i.review.introducedErrors : i.errors;
	const w = i.review ? i.review.introducedWarns : i.warns;
	return Math.round((base / (1 + (5 * e + w) / 20)) * 100) / 100;
}

/** Heuristic, informational: does the source mention each required state. Not a gate. */
const STATE_PATTERNS: Record<string, RegExp> = {
	empty: /EmptyState|EmptyResults|\.length\s*(?:===?|<)\s*[01]\b|\bempty\b|nenhum|vazi/i,
	loading: /Skeleton|\bloading\b|Spinner|Progress|carregando/i,
	error: /\berror\b|\berro\b|ErrorState|failed|falha|Alert\b/i,
	long: /truncate|ellipsis|line-clamp|text-overflow|Truncate|clamp/i,
	success: /toast|\bsuccess\b|\bsaved\b|salv|sucesso/i,
	validation: /\binvalid\b|required|validat|obrigat|error=|errorText|helperText/i,
};

export function statesFound(task: Pick<Task, "states">, source: string): string[] {
	return task.states.filter((s) =>
		(STATE_PATTERNS[s] ?? new RegExp(`\\b${s}\\b`, "i")).test(source)
	);
}
