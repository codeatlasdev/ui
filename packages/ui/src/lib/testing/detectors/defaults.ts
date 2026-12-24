// The detectors and thresholds of `detect` (@codeatlasdev/ui/testing/detectors): data only, passed to the page as an argument.

/** New in 5.3: they run when `only` names them, so a suite that passed does not fail on a minor. All run by default in 6.0. */
export const LATER_DETECTORS: readonly string[] = ["covered-control"];

/** Every detector `only` takes, in the order `detect` runs them. */
export const DETECTORS = [
	"sideways-scroll", // #1736: first, the cause of what the others measure on a page too wide
	"empty-band", // #1290
	"gutter",
	"sibling-overlap",
	"raw-text",
	"action-hierarchy",
	"cls",
	"focus-after-tap",
	// #1003: the DOM-measurable rules of "alive UI" (R1, R4, R5, R7, R8, R9, R14)
	"stretched-card",
	"lonely-kpi",
	"repeated-empty",
	"label-measure",
	"control-wrap",
	"label-overflow",
	"glued-panel",
	"optical-center",
	"long-connector",
	"row-alignment",
	"proportional-digits",
	"truncated-with-room", // #1085: finish ("done with care")
	"edge-mismatch",
	"tight-stack",
	"status-as-action",
	"covered-control", // #2613
] as const;

/** What `detect` runs with no `only`. */
export const BY_DEFAULT: readonly string[] = DETECTORS.filter((d) => !LATER_DETECTORS.includes(d));

/** Thresholds. Every one can be overridden through `detect(page, { … })`. */
export const DEFAULTS = {
	/** `empty-band`: the longest stretch of page height with nothing in it. 490px at 390 wide is the band of #1084. */
	emptyBandPx: 490,
	/** `empty-band`: on a viewport wider than `mobileMaxWidth` the band is at least this share of a screen. */
	emptyBandScreens: 0.6,
	/** `gutter`: the smallest distance between content and the viewport edge (#1154). */
	gutterPx: 12,
	/** `gutter` and `empty-band`: viewports up to this width are phones. */
	mobileMaxWidth: 500,
	/** `sibling-overlap`: shared area, in px², from which two in-flow siblings overlap... */
	overlapMinPx2: 16,
	/** ...and the share of the smaller box that must be covered as well. */
	overlapMinShare: 0.15,
	/** `cls`: the sum of the layout shifts that fails; Google's "good" is 0.1. */
	clsError: 0.1,
	/** `cls`: the sum from which a warning is given. */
	clsWarn: 0.02,
	/** `focus-after-tap`: how many controls are activated at most. */
	tapMax: 6,
	/** `stretched-card` (R1): a card whose content fills less than this share of its box... */
	stretchFill: 0.4,
	/** ...and is at least this tall, beside a card that is full. */
	stretchMinPx: 160,
	/** `lonely-kpi` (R4): the smallest font size, in px, of a number that makes a tile a KPI. */
	kpiMinFontPx: 20,
	/** `label-measure` (R7): the narrowest column, in ch, a wrapping label may have... */
	labelMinCh: 20,
	/** ...and the most lines it may take. */
	labelMaxLines: 3,
	/** `long-connector` (R8): a connector longer than this many times the average label... */
	connectorMaxRatio: 4,
	/** ...or taking more than this share of its row. */
	connectorMaxShare: 0.25,
	/** `row-alignment` (R9) and `edge-mismatch`: the px two edges may differ and still be one edge. */
	alignTolerancePx: 2,
	/** `row-alignment`: the fewest rows that make a list. */
	rowMinRows: 3,
	/** `truncated-with-room`: the free px beside a truncated text from which it did not have to be cut. */
	truncRoomPx: 24,
	/** `edge-mismatch`: the fewest stacked fields that make a group. */
	edgeMinFields: 3,
	/** `optical-center`: how far, in px, a control's capitals may sit from its vertical center. Half a pixel is
	 * the rounding floor of a line box; past one pixel the eye sees a label riding high or low. */
	opticalMaxPx: 1,
	/** `glued-panel`: the least room, in px, between a tab list and the first thing its panel paints. */
	panelGapPx: 8,
	/** `tight-stack`: the smallest gap, in px, between two stacked fields (with their labels). */
	stackMinPx: 8,
	/** `status-as-action`: a status as tall as this share of a button beside it reads as a button. */
	statusActionShare: 0.9,
	/** `status-as-action`: how far, in px, a button may be from the status and still be "beside" it. */
	statusActionNearPx: 64,
};
