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
 * | `lone-action` | a phone's first row under the bar that is one small button (#2416) |
 * | `stacked-fields` | filters stacked at full width on a wide screen (#2609) |
 * | `pane-gutter` | content glued to an edge of its pane, or past the window, on a wide screen (#2607) |
 * | `frame` | needless, phantom and double scroll, a crowded header, an empty runaway column (#2823) |
 * | `button-fit` | on a phone, a button cut by the window edge or with its label on two lines (#3056) |
 *
 * ```ts
 * import { detectCraft } from "@codeatlasdev/ui/testing/detectors/craft";
 * expect(await detectCraft(page)).toEqual([]);
 * ```
 *
 * The dev overlay, `codeatlas-ui audit` and the MCP `audit_screen` run all of them.
 */
import type { Finding, PlaywrightPageLike } from "../detectors.js";
import {
	CRAFT_DETECTORS,
	type CraftDetectorName,
	LATER_CRAFT_DETECTORS,
} from "./craft-defaults.js";
import { askedDetectors, finish, pageOf, runnerFor } from "./runner.js";

export { CRAFT_DETECTORS, type CraftDetectorName };

/** Options of {@link detectCraft}. */
export interface CraftOptions {
	/** Run only these detectors; an unknown name throws. */
	only?: readonly CraftDetectorName[];
}

/** Each detector is loaded by the run that asks for it. In the order of {@link CRAFT_DETECTORS}: no name twice (size). */
const IN_PAGE: (() => Promise<{ craftInPage: () => Finding[]; setup?: () => void }>)[] = [
	() => import("./mid-word-break.js"),
	() => import("./ua-appearance.js"),
	() => import("./see-through-bar.js"),
	() => import("./colorless-screen.js"),
	() => import("./cell-offset.js"),
	() => import("./touching-blocks.js"),
	() => import("./outside-nav.js"),
	() => import("./zero-wall.js"),
	() => import("./mixed-language.js"),
	() => import("./contrast-text.js"),
	() => import("./accessible-name.js"),
	() => import("./lone-action.js"),
	() => import("./stacked-fields.js"),
	() => import("./pane-gutter.js"),
	() => import("./frame.js"),
	() => import("./button-fit.js"),
];

/** Runs the craft detectors on a Playwright `Page` or the `Window` this code runs in; findings, errors first. */
export async function detectCraft(
	target: Window | PlaywrightPageLike,
	options: CraftOptions = {}
): Promise<Finding[]> {
	const known: readonly string[] = CRAFT_DETECTORS;
	const only =
		askedDetectors(options.only, known) ?? known.filter((d) => !LATER_CRAFT_DETECTORS.includes(d));
	const run = runnerFor(pageOf(target));
	// Loaded with the first run, a chunk of its own as `ignore.js` is.
	await run((await import("./selector.js")).installSelector);
	const out: Finding[] = [];
	for (const name of only) {
		const { setup, craftInPage } = await IN_PAGE[known.indexOf(name)]();
		if (setup) await run(setup);
		out.push(...(await run(craftInPage)));
	}
	return finish(run, out);
}
