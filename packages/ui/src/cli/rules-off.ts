// How a rule is turned off, said once per run (#2534): the line of `ui-guard.config.json`, at the point of failure.
import { sourceRules } from "../lib/rules/source.ts";

export const AUTHORING_RULES: readonly string[] = sourceRules.map((r) => r.id);

/** From this many findings, when it is most of them, a rule is the noise the run has to name. */
const MANY = 10;

const config = (rule: string) => `{ "rules": { "${rule}": "off" } } in ui-guard.config.json`;

/** The line to print after the findings, or `undefined` when there is nothing to say. */
export function offHint(rules: readonly string[]): string | undefined {
	const count = new Map<string, number>();
	for (const r of rules) count.set(r, (count.get(r) ?? 0) + 1);
	const [top, n] = [...count].sort((a, b) => b[1] - a[1])[0] ?? [];
	if (top && n! >= MANY && n! * 2 >= rules.length && top === "i18n-literal")
		return `${n} i18n-literal findings. An app in one language? Add ${config(top)}.`;
	if (top && n! >= MANY && n! * 2 >= rules.length && AUTHORING_RULES.includes(top))
		return `${n} ${top} findings. Not a rule of this app? Add ${config(top)}.`;
	const first = rules.find((r) => AUTHORING_RULES.includes(r));
	return first ? `To turn a rule off: ${config(first)}.` : undefined;
}
