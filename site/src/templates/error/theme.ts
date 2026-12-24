import type { ThemeOptions } from "@codeatlasdev/ui/astro";
import { readable } from "../_shared/readable.ts";

/** Halyard: website hosting. Deep sea blue, near-square corners, outlined surfaces, headings in a mono face. */
export const theme: ThemeOptions = {
	presets: [{ id: "halyard", label: "Halyard", color: "#0b63ab" }],
	defaultPreset: "halyard",
	look: "soft",
	defaultScheme: "system",
	defaultStyle: "outlined",
	radius: 0.35,
	controlRadius: "sm",
	fonts: {
		display: 'ui-monospace, "SF Mono", "Cascadia Mono", Menlo, Consolas, monospace',
	},
	typography: { weights: { heading: 700 }, headingTracking: "-0.04em" },
	overrides: { light: readable, dark: readable },
};
