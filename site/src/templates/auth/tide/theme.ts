import type { ThemeOptions } from "@codeatlasdev/ui/astro";
import { readable } from "../../_shared/readable.ts";

/** Tide: a personal bank. Calm teal, soft corners, a humanist face. */
export const theme: ThemeOptions = {
	presets: [{ id: "tide", label: "Tide", color: "#0f766e" }],
	defaultPreset: "tide",
	look: "soft",
	radius: 1.5,
	controlRadius: "lg",
	fonts: {
		display:
			'"Avenir Next", Avenir, "Segoe UI Variable Display", "Segoe UI", system-ui, sans-serif',
		body: '"Avenir Next", Avenir, "Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif',
	},
	typography: { headingTracking: "-0.02em" },
	overrides: { light: readable, dark: readable },
};
