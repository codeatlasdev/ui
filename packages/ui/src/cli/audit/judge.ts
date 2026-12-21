// What one audit visit runs on the page (split from engine.ts): every detector of `detect` but the tap pass (its own
// step), and the detectors of `detectPage` but reflow (a visit of its own), `part-override` without `parts.json`,
// and the opt-in ones (`OPT_IN_PAGE_DETECTORS`) unless `--detectors` names them (#2122).
import { DETECTORS, detect, type Finding } from "../../lib/testing/detectors.ts";
import {
	detectPage,
	OPT_IN_PAGE_DETECTORS as OPT_IN,
	PAGE_DETECTORS,
	type PageLike,
} from "../../lib/testing/detectors/page.ts";
import type { PartsData } from "../../lib/testing/parts.ts";

const NO_TAP = DETECTORS.filter((d) => d !== "focus-after-tap");

/** The `detectPage` detectors a visit runs. */
export const visitPageDetectors = (o: { parts?: PartsData; detectors?: readonly string[] }) =>
	PAGE_DETECTORS.filter((d) =>
		d === "reflow" || (d === "part-override" && !o.parts)
			? false
			: !OPT_IN.includes(d) || !!o.detectors?.includes(d)
	);

/** Every finding of `detect` and `detectPage` on the page as it is. */
export async function judgePage(
	page: PageLike,
	o: { parts?: PartsData; detectors?: readonly string[] }
): Promise<Finding[]> {
	return [
		...(await detect(page, { only: NO_TAP })),
		...(await detectPage(page, { only: visitPageDetectors(o), parts: o.parts })),
	];
}
