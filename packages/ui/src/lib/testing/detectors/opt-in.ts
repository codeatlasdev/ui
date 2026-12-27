/**
 * Opt-in detectors (#2122, #2126): `@codeatlasdev/ui/testing/detectors/opt-in`. Checks that do more than read the
 * page, so they run only when named and live apart from `detectPage`, whose bundle stays as it was:
 *
 * | Detector | What it does to the page |
 * |---|---|
 * | `unreachable-content` | reads only: text or a control past a box that hides its overflow and that no gesture scrolls (#1872); `codeatlas-ui audit` runs it by default |
 * | `painted-over` | adds a probe stylesheet and removes it: the labels of a fixed bar under an opaque `pointer-events: none` box (#1846), and text or controls in the flow drawn over each other (#2803); `codeatlas-ui audit` runs it by default |
 * | `focus-return` | presses Enter and Escape on each popup trigger and closes what Escape left open (#1850) |
 * | `scroll-jank` | scrolls each tall box and puts it back; it times frames, so it depends on the machine (#1849) |
 * | `calm-colour` | reads only: colour that carries no meaning (#2584) |
 * | `motion` | opens popups: endless loops, exits, origins, movement under reduced motion (#2593) |
 * | `interaction-shift` | presses safe links, tabs and popups and puts the page back: what moved (#2827) |
 *
 * ```ts
 * import { detectOptIn } from "@codeatlasdev/ui/testing/detectors/opt-in";
 * expect(await detectOptIn(page, { only: ["focus-return", "painted-over"] })).toEqual([]);
 * ```
 *
 * Same findings as the other detectors (`explain()` of `@codeatlasdev/ui/rules` adds the rule). `codeatlas-ui audit
 * --detectors` and the MCP `audit_screen({ detectors })` run them through this entry.
 */
import type { Finding, PlaywrightPageLike } from "../detectors.js";
import { focusReturn } from "./focus-return.js";
import { paintedOverInPage } from "./painted-over.js";
import { askedDetectors, finish, pageOf, runnerFor } from "./runner.js";
import { scrollJankInPage } from "./scroll-jank.js";
import { unreachableInPage } from "./unreachable.js";

/** Every opt-in detector, in the order {@link detectOptIn} runs them. */
export const OPT_IN_DETECTORS = [
	"unreachable-content",
	"painted-over",
	"focus-return",
	"scroll-jank",
	"calm-colour",
	"interaction-shift",
	"motion",
] as const;

/** The name of a detector of {@link OPT_IN_DETECTORS}. */
export type OptInDetectorName = (typeof OPT_IN_DETECTORS)[number];

/** Thresholds. Every one can be overridden through `detectOptIn(page, { … })`. */
export const OPT_IN_DEFAULTS = {
	/** `unreachable-content`: the px a clipping box must hide (and be tall) to count; under it is a crop or a collapse. */
	unreachableMinPx: 40,
	/** `focus-return`: how many popup triggers are opened and closed with Escape at most. */
	focusReturnMax: 8,
	/** `scroll-jank`: the longest a frame of a scroll may take, in ms (two frames at 60 Hz). */
	jankFrameMs: 34,
	/** `scroll-jank`: how far the content height may move while it scrolls, in px. */
	jankDriftPx: 50,
	/** `scroll-jank`: how many scroll boxes (the page first) are scrolled at most. */
	jankMaxBoxes: 3,
};

/** Options of {@link detectOptIn}: the detectors to run (at least one) and any threshold. */
export type OptInOptions = Partial<typeof OPT_IN_DEFAULTS> & {
	only: readonly OptInDetectorName[];
};

/**
 * Runs the named opt-in detectors on a Playwright `Page` (the real keys) or the `Window` this code runs in (a click
 * and a `keydown` of Escape), and returns their findings, errors first. An unknown name throws.
 */
export async function detectOptIn(
	target: Window | PlaywrightPageLike,
	opts: OptInOptions
): Promise<Finding[]> {
	const { only: asked, ...thresholds } = opts;
	const only = askedDetectors(asked, OPT_IN_DETECTORS) ?? [];
	const o = { ...OPT_IN_DEFAULTS, ...thresholds };
	const page = pageOf<PlaywrightPageLike>(target);
	const run = runnerFor(page);
	const named = (name: OptInDetectorName) => only.includes(name);
	const out: Finding[] = [];
	if (!only.length) return out;
	// Loaded with the first run, a chunk of its own as `ignore.js` is.
	await run((await import("./selector.js")).installSelector);
	if (named("unreachable-content")) out.push(...(await run(unreachableInPage, o.unreachableMinPx)));
	if (named("painted-over")) {
		const { overlappingInPage } = await import("./overlapping.js"); // not in the bundle of the others
		out.push(...(await run(paintedOverInPage)), ...(await run(overlappingInPage)));
	}
	if (named("focus-return")) out.push(...(await focusReturn(run, page, o.focusReturnMax)));
	if (named("scroll-jank")) {
		const jank = { frameMs: o.jankFrameMs, driftPx: o.jankDriftPx, max: o.jankMaxBoxes };
		out.push(...(await run(scrollJankInPage, jank)));
	}
	// Loaded by the run that asks for them: not in the bundle of the others. The last one presses things.
	if (named("calm-colour")) out.push(...(await run((await import("./calm-colour.js")).inPage)));
	if (named("motion")) out.push(...(await (await import("./motion.js")).act(run, page)));
	if (named("interaction-shift"))
		out.push(...(await (await import("./interaction-shift.js")).act(run)));
	return finish(run, out);
}
