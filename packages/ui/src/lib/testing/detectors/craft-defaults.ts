// The names of the craft detectors: data only, so the dev overlay lists them before it loads their code.

/** New in 5.3 and later: `detectCraft` runs them when `only` names them. All run by default in 6.0. */
export const LATER_CRAFT_DETECTORS: readonly string[] = ["pane-gutter", "frame", "button-fit"];

/** Every craft detector, in the order `detectCraft` runs them. */
export const CRAFT_DETECTORS = [
	"mid-word-break",
	"ua-appearance",
	"see-through-bar",
	"colorless-screen",
	"cell-offset",
	"touching-blocks",
	"outside-nav",
	"zero-wall",
	"mixed-language",
	"contrast-text",
	"accessible-name",
	"lone-action",
	"stacked-fields",
	"pane-gutter",
	"frame",
	"button-fit",
] as const;

/** The name of a detector of {@link CRAFT_DETECTORS}. */
export type CraftDetectorName = (typeof CRAFT_DETECTORS)[number];
