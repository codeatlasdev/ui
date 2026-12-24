import type { ThemeOptions } from "@codeatlasdev/ui/astro";
import { readable } from "../_shared/readable.ts";

/** Relay: a support inbox. Electric indigo, tight corners, compact rows. */
export const theme: ThemeOptions = {
	presets: [{ id: "relay", label: "Relay", color: "#4f39e6" }],
	defaultPreset: "relay",
	look: "soft",
	defaultScheme: "system",
	defaultStyle: "flat",
	radius: 0.6,
	controlRadius: "sm",
	density: "compact",
	overrides: { light: readable, dark: readable },
};
