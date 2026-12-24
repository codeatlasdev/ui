/** Page checks loaded by the run that asks for them, so the entry stays in its budget. */
import type { DetectorName, Finding } from "../detectors.js";
import { coveredControlInPage } from "./covered-control.js"; // #2613
import { labelOverflowInPage } from "./label-overflow.js"; // #1783
import { placeholderCutInPage } from "./placeholder-cut.js"; // #2613
import type { runnerFor } from "./runner.js";

export async function deferredFindings(
	run: ReturnType<typeof runnerFor>,
	want: (name: DetectorName) => boolean
): Promise<Finding[]> {
	const out: Finding[] = [];
	if (want("label-overflow")) out.push(...(await run(labelOverflowInPage)));
	if (want("covered-control")) out.push(...(await run(coveredControlInPage)));
	if (want("truncated-with-room")) out.push(...(await run(placeholderCutInPage)));
	return out;
}
