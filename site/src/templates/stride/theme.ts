import type { ThemeOptions } from "@codeatlasdev/ui/astro";
import { readable } from "../_shared/readable.ts";

/** Stride: a running coach. Track orange, round and airy. */
export const theme: ThemeOptions = {
	presets: [{ id: "stride", label: "Stride", color: "#d9480f" }],
	defaultPreset: "stride",
	look: "soft",
	defaultScheme: "system",
	defaultStyle: "tonal",
	radius: 1.8,
	controlRadius: "pill",
	density: "airy",
	typography: { weights: { heading: 800 }, headingTracking: "-0.035em" },
	overrides: { light: readable, dark: readable },
};
