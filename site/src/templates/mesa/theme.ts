import type { ThemeOptions } from "@codeatlasdev/ui/astro";
import { readable } from "../_shared/readable.ts";

/** Mesa: a dining room. Bottle green, soft corners, surfaces told apart by tone. */
export const theme: ThemeOptions = {
	presets: [{ id: "mesa", label: "Mesa", color: "#1f6b4a" }],
	defaultPreset: "mesa",
	look: "soft",
	defaultScheme: "system",
	defaultStyle: "flat",
	radius: 0.9,
	overrides: { light: readable, dark: readable },
};
