import type { ThemeOptions } from "@codeatlasdev/ui/astro";

const SANS =
	'"Host Grotesk Variable", "Host Grotesk Fallback", ui-sans-serif, system-ui, sans-serif';

/**
 * The look of this site: soft paper, ink, one warm colour. The main action is ink, so colour is free to say what the
 * examples are: each of them brings its own. No pattern on the page and no shadow on what does not float.
 */
export const theme: ThemeOptions = {
	presets: [
		{
			id: "atlas",
			label: "CodeAtlas",
			color: "#d8430b",
			// The domain colours the token demos read.
			tokens: {
				status: {
					new: { light: "#1d5fa8", dark: "#8fc0f5" },
					won: { light: "#1c7a4a", dark: "#7fd6a6" },
					lost: { light: "#b3362b", dark: "#f59d93" },
				},
			},
			colors: {
				light: {
					brandFill: "#17171a",
					brandFillHover: "#34343a",
					brandContrast: "#ffffff",
					background: "#efefec",
					sunken: "#e6e6e2",
					surface: "#ffffff",
					overlay: "#ffffff",
					text: "#17171a",
					textSecondary: "#56555d",
					borderSubtle: "#17171a14",
					border: "#17171a26",
				},
				dark: {
					brand: "#ff8a5c",
					brandFill: "#f4f4f2",
					brandFillHover: "#d9d9d5",
					brandContrast: "#17171a",
					background: "#0c0c0e",
					sunken: "#060607",
					surface: "#1d1d21",
					overlay: "#28282e",
					text: "#f4f4f2",
					textSecondary: "#b0afb6",
					borderSubtle: "#ffffff17",
					border: "#ffffff2b",
				},
			},
		},
	],
	defaultPreset: "atlas",
	defaultScheme: "system",
	look: "soft",
	radius: 1.25,
	fonts: { body: SANS, display: SANS },
	typography: { weights: { heading: 600, semibold: 600 }, headingTracking: "-0.03em" },
};
