/**
 * `auditAlive` (#1003): the measurable rules of "alive UI" in one call, for a page in Playwright or a DOM
 * test. The detectors of `@codeatlasdev/ui/testing/detectors` cover R1 (stretched card), R4 (lonely KPI),
 * R5 (repeated empty states), R7 (label measure), R8 (long connector), R9 (row alignment) and R14
 * (proportional digits); this adds R2 (no empty area over a third of the first desktop screen) and R10
 * (a page of at most 2.5 screens).
 *
 * ```ts
 * import { auditAlive } from "@codeatlasdev/ui/testing";
 * expect(await auditAlive(page)).toEqual([]);
 * ```
 */

import {
	type DetectOptions,
	type DetectorName,
	detect,
	type Finding,
	type PlaywrightPageLike,
} from "./detectors.js";
import { ALIVE_MEASURES, EMPTINESS } from "./detectors/alive-defaults.js";
import { type EmptinessOptions, emptinessInPage } from "./detectors/emptiness.js";
import { finish, pageOf, runnerAtTop } from "./detectors/runner.js";
import { installSelector } from "./detectors/selector.js";

/** The detectors {@link auditAlive} runs. */
export const ALIVE_DETECTORS: readonly DetectorName[] = [
	"stretched-card",
	"lonely-kpi",
	"repeated-empty",
	"label-measure",
	"long-connector",
	"row-alignment",
	"proportional-digits",
	"empty-band",
];

export { ALIVE_MEASURES };

/** Options of {@link auditAlive}: the detector thresholds, plus R2 and R10. */
export type AliveOptions = Omit<DetectOptions, "only"> & {
	/** R2: the largest empty rectangle of the first desktop screen, as a share of it. @default 1/3 */
	deadAreaShare?: number;
	/** R10: the page height, in screens, from which it is too long to find what matters. @default 2.5 */
	maxScreens?: number;
};

/** `dead-area` and `long-page` alone, as the audit and the dev overlay run them: `long-page` judges app screens only. */
export async function measureEmptiness(
	target: Window | PlaywrightPageLike,
	{
		deadAreaShare = EMPTINESS.deadAreaShare,
		maxScreens = EMPTINESS.maxScreens,
		appOnly = true,
	}: Partial<EmptinessOptions> = {}
): Promise<Finding[]> {
	const run = runnerAtTop(pageOf(target));
	await run(() => window.scrollTo(0, 0));
	await run(installSelector);
	return finish(run, await run(emptinessInPage, { deadAreaShare, maxScreens, appOnly }));
}

/** Runs the alive detectors and R2/R10 on a Playwright page or on the current window. */
export async function auditAlive(
	target: Window | PlaywrightPageLike,
	opts: AliveOptions = {}
): Promise<Finding[]> {
	const { deadAreaShare, maxScreens, ...thresholds } = opts;
	return [
		...(await detect(target, { ...thresholds, only: ALIVE_DETECTORS })),
		...(await measureEmptiness(target, { deadAreaShare, maxScreens, appOnly: false })),
	];
}
