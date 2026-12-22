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
 * | `contrast-text` | text under 4.5:1 (3:1 when large) against what is painted behind it (#2416) |
 * | `accessible-name` | a button, a link, a field or an image with no name for a screen reader (#2416) |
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
const IN_PAGE: Record<
	CraftDetectorName,
	() => Promise<{ craftInPage: () => Finding[]; setup?: () => void }>
> = {
	"mid-word-break": () => import("./mid-word-break.js"),
	"ua-appearance": () => import("./ua-appearance.js"),
	"see-through-bar": () => import("./see-through-bar.js"),
	"colorless-screen": () => import("./colorless-screen.js"),
	"cell-offset": () => import("./cell-offset.js"),
	"touching-blocks": () => import("./touching-blocks.js"),
	"outside-nav": () => import("./outside-nav.js"),
	"zero-wall": () => import("./zero-wall.js"),
	"mixed-language": () => import("./mixed-language.js"),
	"contrast-text": () => import("./contrast-text.js"),
	"accessible-name": () => import("./accessible-name.js"),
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
	for (const name of CRAFT_DETECTORS) {
		if (only && !only.includes(name)) continue;
		const { setup, craftInPage } = await IN_PAGE[name]();
		if (setup) await run(setup);
		out.push(...(await run(craftInPage)));
	}
	return finish(run, out);
}
