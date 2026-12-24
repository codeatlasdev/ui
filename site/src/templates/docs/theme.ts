import type { ThemeOptions } from "@codeatlasdev/ui/astro";
import { readable } from "../_shared/readable.ts";

const SANS =
	'"Gill Sans", "Gill Sans Nova", "Gill Sans MT", Calibri, "Segoe UI", system-ui, sans-serif';

/** Wren: a messaging API. Plum, soft corners, a humanist face. */
export const theme: ThemeOptions = {
	presets: [{ id: "wren", label: "Wren", color: "#9d2463" }],
	defaultPreset: "wren",
	look: "soft",
	defaultScheme: "system",
	radius: 0.8,
	fonts: { body: SANS, display: SANS },
	typography: { headingTracking: "-0.01em" },
	overrides: { light: readable, dark: readable },
};
