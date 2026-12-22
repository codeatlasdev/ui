/**
 * Craft detectors (#2239 to #2247): `@codeatlasdev/ui/testing/detectors/craft`. The slips a person sees at once and no
 * standard names, on any page. They only read it.
 *
 * | Detector | What it finds |
 * |---|---|
 * | `mid-word-break` | a word or a number painted on two lines with no hyphen (#2241, #2246) |
 * | `ua-appearance` | a control in the browser's own gray bevel (#2240) |
 * | `see-through-bar` | a bar the page shows through as it scrolls, with no blur (#2247) |
 * | `touching-blocks` | fields or cards stacked with no air between them (#2268) |
 * | `outside-nav` | text of a sidebar painted past its side, over the page (#2238) |
 * | `zero-wall` | numbers that all read zero beside an empty chart (#2235) |
 * | `cell-offset` | a table column that starts a few pixels off its header (#2237) |
 * | `colorless-screen` | an app screen where only the controls and the statuses have a colour (#2237) |
 * | `mixed-language` | a button or a title in English on a Portuguese screen, or the reverse (#2300) |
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
import { askedDetectors, finish, pageOf, runnerFor } from "./runner.js";
import { installSelector } from "./selector.js";

export { CRAFT_DETECTORS, type CraftDetectorName };

/** Options of {@link detectCraft}. */
export interface CraftOptions {
	/** Run only these detectors; an unknown name throws. */
	only?: readonly CraftDetectorName[];
}

/** Each detector is loaded by the run that asks for it. */
const IN_PAGE: Record<CraftDetectorName, () => Promise<() => Finding[]>> = {
	"mid-word-break": async () => (await import("./mid-word-break.js")).midWordBreakInPage,
	"ua-appearance": async () => (await import("./ua-appearance.js")).uaAppearanceInPage,
	"see-through-bar": async () => (await import("./see-through-bar.js")).seeThroughBarInPage,
	"colorless-screen": async () => (await import("./colorless-screen.js")).colorlessScreenInPage,
	"cell-offset": async () => (await import("./cell-offset.js")).cellOffsetInPage,
	"touching-blocks": async () => (await import("./touching-blocks.js")).touchingBlocksInPage,
	"outside-nav": async () => (await import("./outside-nav.js")).outsideNavInPage,
	"zero-wall": async () => (await import("./zero-wall.js")).zeroWallInPage,
	"mixed-language": async () => (await import("./mixed-language.js")).mixedLanguageInPage,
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
		if (!only || only.includes(name)) out.push(...(await run(await IN_PAGE[name]())));
	return finish(run, out);
}
