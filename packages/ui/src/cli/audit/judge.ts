// What one audit visit runs on the page (split from engine.ts): every detector of `detect` but the tap pass (its own
// step), the detectors of `detectPage` but reflow (a visit of its own) and `part-override` without `parts.json`, and
// the opt-in detectors `--detectors` names (#2122, #2126). The craft detectors and the two measures of emptiness all run.
import { measureEmptiness } from "../../lib/testing/alive.ts";
import { DETECTORS, detect, type Finding } from "../../lib/testing/detectors.ts";
import { detectCraft } from "../../lib/testing/detectors/craft.ts";
import { detectOptIn, type OptInDetectorName } from "../../lib/testing/detectors/opt-in.ts";
import { detectPage, PAGE_DETECTORS, type PageLike } from "../../lib/testing/detectors/page.ts";
import type { PartsData } from "../../lib/testing/parts.ts";
import { unmeasuredNote } from "./notes.ts";

export type { OptInDetectorName };

/** What `contrast-text` counted and did not judge (#2416). */
const unmeasuredInPage = () => (window as unknown as { __caUnmeasured?: number }).__caUnmeasured;

const NO_TAP = DETECTORS.filter((d) => d !== "focus-after-tap");

/** The `detectPage` detectors a visit runs. */
export const visitPageDetectors = (o: { parts?: PartsData }) =>
	PAGE_DETECTORS.filter((d) => d !== "reflow" && (d !== "part-override" || !!o.parts));

/**
 * Every finding of `detect`, `detectCraft`, `detectPage` and the named opt-in detectors on the page as it is. What
 * could not be measured goes to `notes`.
 */
export async function judgePage(
	page: PageLike,
	o: { parts?: PartsData; detectors?: readonly OptInDetectorName[] },
	notes: string[]
): Promise<Finding[]> {
	const found = [
		...(await detect(page, { only: NO_TAP })),
		...(await detectCraft(page)),
		...(await measureEmptiness(page)),
		...(await detectPage(page, { only: visitPageDetectors(o), parts: o.parts })),
		...(o.detectors?.length ? await detectOptIn(page, { only: o.detectors }) : []),
	];
	const unmeasured = Number(await page.evaluate(unmeasuredInPage));
	if (unmeasured > 0) notes.push(unmeasuredNote(unmeasured));
	return found;
}
