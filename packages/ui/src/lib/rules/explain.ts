// `findingFrom` and `explain`: a rule's text around what was measured. Imported by every detector bundle and the dev
// audit client, so it reads only the measured topics (`measured.ts`), never the source-only rules.
import { MEASURED_TOPICS } from "./measured.js";
import type { Rule, RuleFinding, RuleSeverity } from "./types.js";

export type { RuleFinding };

/** The rules `explain` knows: the measured topics, plus the ones `index.ts` adds for the whole registry. */
export const MEASURED = new Map(MEASURED_TOPICS.flatMap((t) => t.rules).map((r) => [r.id, r]));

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
	const rule = MEASURED.get(id ?? detector);
	if (!rule || rule.detector !== detector)
		throw new Error(`no rule for detector "${detector}"${id ? ` under "${id}"` : ""}`);
	return findingFrom(rule, message, where);
}
