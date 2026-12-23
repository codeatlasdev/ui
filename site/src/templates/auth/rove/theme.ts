import type { ThemeOptions } from "@codeatlasdev/ui/astro";

/** Rove: shared e-bikes. Violet, round, flat, with a geometric face. */
export const theme: ThemeOptions = {
	presets: [{ id: "rove", label: "Rove", color: "#5b2be0" }],
	defaultPreset: "rove",
	defaultStyle: "flat",
	radius: 2,
	controlRadius: "pill",
	fonts: {
		display: 'Futura, "Century Gothic", "Avenir Next", "Trebuchet MS", system-ui, sans-serif',
	},
	typography: { headingTracking: "-0.01em", weights: { heading: 700 } },
};
