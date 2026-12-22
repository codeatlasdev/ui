/**
 * Craft detectors (#2239 to #2247): `@codeatlasdev/ui/testing/detectors/craft`. The slips a person sees at once and no
 * standard names, on any page. They only read it.
 *
 * | Detector | What it finds |
 * |---|---|
 * | `mid-word-break` | a word or a number painted on two lines with no hyphen (#2241, #2246) |
 * | `ua-appearance` | a control in the browser's own gray bevel (#2240) |
 * | `see-through-bar` | a bar the page shows through as it scrolls, with no blur (#2247) |
 *
 * ```ts
 * import { detectCraft } from "@codeatlasdev/ui/testing/detectors/craft";
 * expect(await detectCraft(page)).toEqual([]);
 * ```
 *
 * The dev overlay, `codeatlas-ui audit` and the MCP `audit_screen` run all of them.
 */
import type { Finding, PlaywrightPageLike } from "../detectors.js";
import { CRAFT_DETECTORS, type CraftDetectorName } from "./craft-defaults.js";
import { midWordBreakInPage } from "./mid-word-break.js";
import { askedDetectors, bySeverity, pageOf, runnerFor } from "./runner.js";
import { seeThroughBarInPage } from "./see-through-bar.js";
import { installSelector } from "./selector.js";
import { uaAppearanceInPage } from "./ua-appearance.js";

export { CRAFT_DETECTORS, type CraftDetectorName };

/** Options of {@link detectCraft}. */
export interface CraftOptions {
	/** Run only these detectors; an unknown name throws. */
	only?: readonly CraftDetectorName[];
}

const IN_PAGE: Record<CraftDetectorName, () => Finding[]> = {
	"mid-word-break": midWordBreakInPage,
	"ua-appearance": uaAppearanceInPage,
	"see-through-bar": seeThroughBarInPage,
};

/** Runs the craft detectors on a Playwright `Page` or the `Window` this code runs in; findings, errors first. */
export async function detectCraft(
	target: Window | PlaywrightPageLike,
	{ only: asked }: CraftOptions = {}
): Promise<Finding[]> {
	const only = askedDetectors(asked, CRAFT_DETECTORS);
	const run = runnerFor(pageOf(target));
	await run(installSelector);
	const out: Finding[] = [];
	for (const name of CRAFT_DETECTORS)
		if (!only || only.includes(name)) out.push(...(await run(IN_PAGE[name])));
	return bySeverity(out);
}
