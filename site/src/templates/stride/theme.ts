import type { ThemeOptions } from "@codeatlasdev/ui/astro";

/** Stride: a running coach. Track orange, pill shapes, airy, heavy italic-free headings. */
export const theme: ThemeOptions = {
	presets: [{ id: "stride", label: "Stride", color: "#d9480f" }],
	defaultPreset: "stride",
	defaultScheme: "system",
	defaultStyle: "tonal",
	radius: 1.8,
	controlRadius: "pill",
	density: "airy",
	typography: { weights: { heading: 800 }, headingTracking: "-0.035em" },
};
