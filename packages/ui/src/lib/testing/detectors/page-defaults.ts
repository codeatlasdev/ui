// The detector names and thresholds of `detectPage` (@codeatlasdev/ui/testing/detectors/page): data only.

import type { PlaywrightPageLike } from "../page-like.js";
import type { PartsData } from "../parts.js";
import { REFLOW_WIDTH } from "../viewports.js";

/** Every detector of this subpath, in the order {@link detectPage} runs them. */
export const PAGE_DETECTORS = [
	// #1580: standards
	"target-size",
	"reflow",
	"text-spacing",
	"text-zoom",
	"focus-obscured",
	"reduced-motion",
	"modal-stack",
	"button-hierarchy",
	"line-length",
	"off-scale",
	// #1581: components
	"reimplemented-component",
	"contract",
	"part-override",
	// Opt-in (#2122): run only when `only` names them, see OPT_IN_PAGE_DETECTORS
	"unreachable-content", // #1872
	"painted-over", // #1846
	"focus-return", // #1850: presses Enter and Escape on the page's popups
	"scroll-jank", // #1849: times frames, so it depends on the machine
] as const;

/** The name of a detector of {@link PAGE_DETECTORS}. */
export type PageDetectorName = (typeof PAGE_DETECTORS)[number];

/** Detectors {@link detectPage} runs only when `only` names them (`codeatlas-ui audit --detectors`). */
export const OPT_IN_PAGE_DETECTORS: readonly PageDetectorName[] = [
	"unreachable-content",
	"painted-over",
	"focus-return",
	"scroll-jank",
];

/** Thresholds. Every one can be overridden through `detectPage(page, { … })`. */
export const PAGE_DEFAULTS = {
	/** `target-size`: the smallest side of a pointer target, in CSS px (WCAG 2.5.8). */
	targetMinPx: 24,
	/** `target-size`: the smallest side, under a coarse pointer, from which no warning is given (HIG 44 pt). */
	targetCoarsePx: 44,
	/** `reflow`: the viewport width, in CSS px, the page must fit (WCAG 1.4.10). */
	reflowWidth: REFLOW_WIDTH,
	/** `text-zoom`: the factor the root font size is multiplied by. */
	zoom: 2,
	/** `focus-obscured`: how many stops of the Tab order are visited at most. */
	focusMax: 40,
	/** `modal-stack`: the share of its anchor a popover may cover. */
	popoverCoverShare: 0.25,
	/** `button-hierarchy`: the most prominent buttons a region may have. */
	prominentMax: 2,
	/** `line-length`: warn under this many characters per line... */
	lineMin: 45,
	/** ...warn over this many... */
	lineMax: 75,
	/** ...and fail over this many (WCAG 1.4.8). */
	lineError: 80,
	/** `off-scale`: the px (and ratio times 100) a value may differ from a step of the scale. */
	scaleTolerance: 0.5,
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

/** The thresholds of {@link PAGE_DEFAULTS}. */
export type PageThresholds = typeof PAGE_DEFAULTS;

/** Options of `detectPage`. */
export type PageDetectOptions = Partial<PageThresholds> & {
	/** Run only these detectors (names of {@link PAGE_DETECTORS}); an unknown name, or one the target cannot drive, throws. */
	only?: readonly string[];
	/** `target-size`: judge as a coarse pointer (`true`) or a fine one (`false`); default `matchMedia("(pointer: coarse)")`. */
	coarse?: boolean;
	/** `part-override`: the library's `dist/parts.json`. Without it the detector does not run. */
	parts?: PartsData;
};

/** What the detectors that resize the viewport or emulate a media feature need of a Playwright `Page`, besides {@link PlaywrightPageLike}. */
export interface PageLike extends PlaywrightPageLike {
	setViewportSize?: (size: { width: number; height: number }) => Promise<void>;
	emulateMedia?: (options: { reducedMotion?: "reduce" | "no-preference" | null }) => Promise<void>;
}

/** A phase of `inPage` (page.ts): what it reads or changes. */
export type Phase =
	| "static"
	| "reflow"
	| "motion"
	| "focus-all"
	| "focus-reset"
	| "focus-step"
	| "focus-clean"
	| "cut-mark"
	| "cut-new:text-spacing"
	| "cut-new:text-zoom"
	| "spacing-on"
	| "spacing-off"
	| "zoom-on"
	| "zoom-off";
