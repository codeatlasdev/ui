import type { ThemeOptions } from "@codeatlasdev/ui/astro";

/** Mesa: a dining room. Bottle green, soft corners, surfaces told apart by tone. */
export const theme: ThemeOptions = {
	presets: [{ id: "mesa", label: "Mesa", color: "#1f6b4a" }],
	defaultPreset: "mesa",
	defaultScheme: "system",
	defaultStyle: "flat",
	radius: 0.9,
};
