// How a screen is written: the checks past what it names. Each walk runs only when the text can hold what it reads,
// so `check` stays in the hooks' budget.
import type { Report } from "../styling.ts";
import { declarations } from "./declarations.ts";
import { checkEffects } from "./effects.ts";
import { checkHandFormat } from "./hand-format.ts";
import { checkAuthoredMarkup } from "./markup.ts";
import { checkMoneyColumns } from "./money-column.ts";
import type { ComponentOf, Node } from "./tree.ts";

const HAND_FORMAT = /toLocale|Intl\.|toFixed/;

export function checkWritten(
	{ fragment, scripts }: { fragment: Node; scripts: Node[] },
	src: string,
	componentOf: ComponentOf,
	imports: number,
	report: Report
) {
	const effects = src.includes("$effect");
	if (effects || imports || src.includes("{#each")) {
		const declared = declarations(scripts);
		checkAuthoredMarkup(fragment, src, componentOf, declared.icons, declared.fixed, report);
		if (effects) checkEffects(scripts, declared, report);
	}
	if (imports && src.includes("SimpleTable")) checkMoneyColumns(fragment, src, componentOf, report);
	if (HAND_FORMAT.test(src)) checkHandFormat([...scripts, fragment], src, report);
}
