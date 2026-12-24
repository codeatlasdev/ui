import type { ThemeOptions } from "@codeatlasdev/ui/astro";
import { readable } from "../../_shared/readable.ts";

/** Folio: one-page sites for freelancers. Rust on warm paper, soft corners, surfaces told apart by tone. */
export const theme: ThemeOptions = {
	presets: [
		{
			id: "folio",
			label: "Folio",
			color: "#b4430f",
			colors: {
				light: { background: "#fbf7f4", surface: "#ffffff", sunken: "#f3ebe5", overlay: "#ffffff" },
				dark: { background: "#141110", surface: "#221d1a", sunken: "#1b1715", overlay: "#2c2622" },
			},
		},
	],
	defaultPreset: "folio",
	look: "soft",
	defaultStyle: "flat",
	radius: 1.25,
	controlRadius: "md",
	fonts: {
		display: '"Helvetica Neue", Helvetica, "Segoe UI", system-ui, sans-serif',
	},
	typography: { weights: { heading: 800 }, headingTracking: "-0.025em" },
	overrides: { light: readable, dark: readable },
};
