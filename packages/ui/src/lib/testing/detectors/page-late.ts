// The detectors of `detectPage` that live in modules of their own, run once the checks of page.ts have put the page
// back: two that only read, one that opens popups and one that scrolls. All four are opt-in (#2122): only when named.
import type { Finding, PlaywrightPageLike } from "../detectors.js";
import { focusReturn } from "./focus-return.js";
import type { PageDetectorName, PageThresholds } from "./page-defaults.js";
import { paintedOverInPage } from "./painted-over.js";
import { scrollJankInPage } from "./scroll-jank.js";
import { unreachableInPage } from "./unreachable.js";

type Run = <A, R>(fn: (arg: A) => R, arg?: A) => Promise<R>;
type Asked = (name: PageDetectorName) => boolean;

/** Each of the four that `only` names. */
export async function lateDetectors(
	run: Run,
	page: PlaywrightPageLike | null,
	o: PageThresholds,
	named: Asked
): Promise<Finding[]> {
	const out: Finding[] = [];
	if (named("unreachable-content")) out.push(...(await run(unreachableInPage, o.unreachableMinPx)));
	if (named("painted-over")) out.push(...(await run(paintedOverInPage)));
	if (named("focus-return")) out.push(...(await focusReturn(run, page, o.focusReturnMax)));
	if (named("scroll-jank")) {
		const jank = { frameMs: o.jankFrameMs, driftPx: o.jankDriftPx, max: o.jankMaxBoxes };
		out.push(...(await run(scrollJankInPage, jank)));
	}
	return out;
}
