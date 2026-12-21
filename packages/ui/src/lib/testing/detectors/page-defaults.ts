// The detector names and thresholds of `detectPage` (@codeatlasdev/ui/testing/detectors/page): data only.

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
] as const;

/** The name of a detector of {@link PAGE_DETECTORS}. */
export type PageDetectorName = (typeof PAGE_DETECTORS)[number];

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
};
