// The names of the craft detectors: data only, so the dev overlay lists them before it loads their code.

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
] as const;

/** The name of a detector of {@link CRAFT_DETECTORS}. */
export type CraftDetectorName = (typeof CRAFT_DETECTORS)[number];
