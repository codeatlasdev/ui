/**
 * The registry of interface rules: `@codeatlasdev/ui/rules`. Every check, message and instruction the library
 * gives about a screen is written here once, with its reason, its fix and the sources that back it
 * (ADR 0004). The same data is `@codeatlasdev/ui/rules.json`, the docs page `/docs/concepts/design-language/`
 * and the skill's `references/rules.md`.
 *
 * ```ts
 * import { getRule, findingFrom } from "@codeatlasdev/ui/rules";
 * const f = findingFrom(getRule("tight-stack")!, "fields of form are stacked 2px apart");
 * f.message; // "... Check: ... Why: ... Fix: ..."
 * ```
 */
import { TOPICS } from "./registry.js";
import type { Rule, RuleFinding, RuleSeverity } from "./types.js";

export type {
	Rule,
	RuleCheckable,
	RuleDetector,
	RuleFinding,
	RuleSeverity,
	RuleStrength,
	RuleTopic,
} from "./types.js";
export { TOPICS };

/** Every rule, in topic order. */
export const rules: readonly Rule[] = TOPICS.flatMap((t) => t.rules);

const BY_ID = new Map(rules.map((r) => [r.id, r]));

/** The rule with this id, or `undefined`. */
export const getRule = (id: string): Rule | undefined => BY_ID.get(id);

/**
 * A finding of `rule`: its check, why and fix from the registry, with what was `measured` on the page.
 * `severity` lowers (or confirms) the rule's own when the measurement is only a warning; `fix` names the exact
 * component, prop or token where the registry's own fix is general (a static check knows the nearest real name).
 */
export function findingFrom(
	rule: Rule,
	measured: string,
	where: Partial<Pick<RuleFinding, "selector" | "rect" | "source" | "owner" | "viewport">> & {
		severity?: RuleSeverity;
		fix?: string;
	} = {}
): RuleFinding {
	const {
		severity = rule.severity,
		selector,
		rect,
		source,
		owner,
		viewport,
		fix = rule.fix,
	} = where;
	return {
		rule: rule.id,
		severity,
		check: rule.check,
		why: rule.why,
		fix,
		measured,
		message: `${measured}. Check: ${rule.check} Why: ${rule.why} Fix: ${fix}`,
		...(selector ? { selector } : {}),
		...(rect ? { rect } : {}),
		...(source ? { source } : {}),
		...(owner ? { owner } : {}),
		...(viewport ? { viewport } : {}),
	};
}

/** What a detector reports: `detect()` of `@codeatlasdev/ui/testing/detectors` and `auditAlive` return it. */
export interface DetectedFinding extends Partial<
	Pick<RuleFinding, "selector" | "rect" | "source" | "owner" | "viewport">
> {
	detector: string;
	severity: RuleSeverity;
	/** What was measured; the registry adds the rest. */
	message: string;
	/** The rule it reports under when the detector has several (`target-size-coarse`); else the detector's own. */
	rule?: string;
}

/**
 * A detector's finding with the registry's check, why and fix: `(await detect(page)).map(explain)`. The
 * detectors themselves carry no prose beyond the measurement, so their bundle stays small. Throws for a
 * detector that has no rule: a test fails first (`tests/rules.test.ts`).
 */
export function explain({ detector, message, rule: id, ...where }: DetectedFinding): RuleFinding {
	const rule = BY_ID.get(id ?? detector);
	if (!rule || rule.detector !== detector)
		throw new Error(`no rule for detector "${detector}"${id ? ` under "${id}"` : ""}`);
	return findingFrom(rule, message, where);
}
