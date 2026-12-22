// What one run of the dev overlay checks (split from audit-client.ts).
import { DETECTORS, type DetectOptions, detect, type Finding } from "../testing/detectors.js";
import { ALIVE_MEASURES, EMPTINESS } from "../testing/detectors/alive-defaults.js";
import { CRAFT_DETECTORS, type CraftDetectorName } from "../testing/detectors/craft-defaults.js";
import { finish, runnerAtTop } from "../testing/detectors/runner.js";
import { installSelector } from "../testing/detectors/selector.js";

const isCraft = (d: string): d is CraftDetectorName => CRAFT_DETECTORS.some((c) => c === d);
const isEmptiness = (d: string) => ALIVE_MEASURES.some((m) => m === d);

/** The detectors a run uses by default: all but the ones that act on the page (`focus-after-tap`) or need a recorder from before the load (`cls`). */
export const DEFAULT_DETECTORS: readonly string[] = [
	...DETECTORS.filter((d) => d !== "focus-after-tap" && d !== "cls"),
	...CRAFT_DETECTORS,
	...ALIVE_MEASURES,
];

/** Runs the named detectors (the default ones without `only`), each through the entry that owns it. */
export async function detectAll(win: Window, opts: DetectOptions): Promise<Finding[]> {
	const names = opts.only ?? DEFAULT_DETECTORS;
	const craft = names.filter(isCraft);
	const rest = names.filter((d) => !isCraft(d) && !isEmptiness(d));
	// Loaded by the first run: the page the person is waiting for does not pay for it.
	const { detectCraft } = await import("../testing/detectors/craft.js");
	const { emptinessInPage } = await import("../testing/detectors/emptiness.js");
	const run = runnerAtTop(null);
	await run(installSelector);
	const empty = names.some(isEmptiness)
		? await finish(run, await run(emptinessInPage, { ...EMPTINESS, appOnly: true }))
		: [];
	return [
		...(rest.length ? await detect(win, { ...opts, only: rest }) : []),
		...(craft.length ? await detectCraft(win, { only: craft }) : []),
		...empty.filter((f) => names.includes(f.detector)),
	];
}
