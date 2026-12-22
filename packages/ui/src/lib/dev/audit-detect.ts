// What one run of the dev overlay checks (split from audit-client.ts).
import { DETECTORS, type DetectOptions, detect, type Finding } from "../testing/detectors.js";
import { CRAFT_DETECTORS, type CraftDetectorName } from "../testing/detectors/craft-defaults.js";

const isCraft = (d: string): d is CraftDetectorName => CRAFT_DETECTORS.some((c) => c === d);

/** The detectors a run uses by default: all but the ones that act on the page (`focus-after-tap`) or need a recorder from before the load (`cls`). */
export const DEFAULT_DETECTORS: readonly string[] = [
	...DETECTORS.filter((d) => d !== "focus-after-tap" && d !== "cls"),
	...CRAFT_DETECTORS,
];

/** Runs the named detectors (the default ones without `only`), each through the entry that owns it. */
export async function detectAll(win: Window, opts: DetectOptions): Promise<Finding[]> {
	const names = opts.only ?? DEFAULT_DETECTORS;
	const craft = names.filter(isCraft);
	const rest = names.filter((d) => !isCraft(d));
	// Loaded by the first run: the page the person is waiting for does not pay for it.
	const { detectCraft } = await import("../testing/detectors/craft.js");
	return [
		...(rest.length ? await detect(win, { ...opts, only: rest }) : []),
		...(craft.length ? await detectCraft(win, { only: craft }) : []),
	];
}
