import type { ThemeOptions } from "@codeatlasdev/ui/astro";
import { readable } from "../_shared/readable.ts";

/** Torra: a coffee roaster that sells beans to cafes. Warm paper and roast orange; surfaces differ by tone, not by line. */
export const theme: ThemeOptions = {
	presets: [
		{
			id: "torra",
			label: "Torra",
			color: "#a8431a",
			colors: {
				light: { background: "#f4efe6", surface: "#fffcf6", sunken: "#ece4d7", overlay: "#fffcf6" },
				dark: {
					background: "#16110e",
					surface: "#201915",
					sunken: "#100c0a",
					overlay: "#2a211c",
					error: "#ff8f85",
				},
			},
		},
	],
	defaultPreset: "torra",
	look: "soft",
	radius: 1.2,
	defaultStyle: "flat",
	elevation: "none",
	// Cards are told apart from the paper by tone, so the flat style's edge is left unpainted.
	overrides: {
		light: { "--ca-edge-surface": "transparent", ...readable },
		dark: { "--ca-edge-surface": "transparent", ...readable },
	},
	typography: { weights: { heading: 700 }, headingTracking: "-0.02em" },
};
