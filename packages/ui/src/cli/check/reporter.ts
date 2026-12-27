// Where the checks of one file put what they find: the registry's rule, the line and column, and the excuses.
import { getRule } from "../../lib/rules/all.ts";
import { findingFrom } from "../../lib/rules/index.ts";
import { WORKAROUND_MARKER } from "../markers.ts";
import { DEPRECATED } from "./deprecated.ts";
import type { Report } from "./styling.ts";
import type { CheckFinding } from "./types.ts";

/** `off`: the rules the app turned off. A workaround marker on the line or the one above excuses a finding. */
export function reporter(file: string, src: string, off: readonly string[] = []) {
	const starts = [0];
	for (let i = src.indexOf("\n"); i >= 0; i = src.indexOf("\n", i + 1)) starts.push(i + 1);
	const where = (offset: number) => {
		let lo = 0;
		let hi = starts.length - 1;
		while (lo < hi) {
			const mid = (lo + hi + 1) >> 1;
			if (starts[mid] <= offset) lo = mid;
			else hi = mid - 1;
		}
		return { file, line: lo + 1, column: offset - starts[lo] + 1 };
	};
	const lines = src.split("\n");
	const out: CheckFinding[] = [];
	const report: Report = (rule, offset, measured, fix, later, edit) => {
		const r = getRule(rule) ?? (rule === DEPRECATED.id ? DEPRECATED : undefined);
		if (!r || off.includes(rule)) return;
		const source = where(offset);
		if (
			[lines[source.line - 1], lines[source.line - 2]].some((l) => l && WORKAROUND_MARKER.test(l))
		)
			return;
		out.push({
			...findingFrom(r, measured, { fix }),
			source,
			...(later && { later }),
			...(edit && { edit }),
		});
	};
	return { out, report, starts };
}
