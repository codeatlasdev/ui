// The label roles on a solid fill, measured by the build as a pair at 4.5:1.
import { ERROR_FILL, oklchCss, SEMANTIC_TONES } from "./semantic-tones.js";

type Scheme = keyof typeof SEMANTIC_TONES;

/** A status tone: the fill is its own colour, and only a hand-set label is measured (a derived one is white or ink). */
const tone = <T extends "success" | "warning" | "info">(name: T) => ({
	fill: name,
	label: `${name}Contrast` as const,
	use: "badge",
	byLabel: true,
	fallback: (scheme: Scheme) => oklchCss(SEMANTIC_TONES[scheme][`--ca-semantic-${name}`]),
});

/** `fallback`: the stylesheet fill when the preset sets only the label. */
export const FILL_PAIRS = [
	{ fill: "brandFill", label: "brandContrast", use: "button", byLabel: false, fallback: () => "" },
	{
		fill: "errorFill",
		label: "errorContrast",
		use: "button",
		byLabel: false,
		fallback: () => oklchCss(ERROR_FILL),
	},
	{
		fill: "highlight",
		label: "highlightContrast",
		use: "menu row",
		byLabel: false,
		fallback: () => "",
	},
	tone("success"),
	tone("warning"),
	tone("info"),
] as const;
