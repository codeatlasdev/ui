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
import { MEASURED } from "./explain.js";
import { OFF_PAGE } from "./off-page.js";
import { TOPICS } from "./registry.js";
import { runtime } from "./runtime.js";
import type { Rule } from "./types.js";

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

for (const r of [...runtime.rules, ...Object.values(OFF_PAGE).flat()]) MEASURED.set(r.id, r);

export { type DetectedFinding, explain, findingFrom } from "./explain.js";
