// The `tone` keys of `ThemeOptions.components`: each pins one component to the calm (neutral) or the brand look,
// over the theme's `look`. Each sets a percentage the component's CSS mixes with.

import type { ComponentTokens } from "./components.js";

export interface ButtonToneTokens {
	/**
	 * Colour of `outlined` and `ghost` buttons that pass no `tone`; `'brand'` paints them in the brand colour.
	 * Sets `--ca-btn-secondary-brand`. @default follows the theme's `look`: brand, or neutral with `look: "calm"`
	 */
	tone?: "neutral" | "brand";
}

export interface AvatarToneTokens {
	/**
	 * `'palette'` colours each fallback by name when the call passes no `tone` (`--ca-avatar-palette`). `'neutral'`
	 * is a wash of the text colour, not the ringed disc of `<Avatar tone="neutral">`. @default follows `look`
	 */
	tone?: "neutral" | "palette";
}

export interface SegmentedToneTokens {
	/** `'brand'`: brand label and edge on the selected segment (`--ca-seg-brand`). @default follows `look` */
	tone?: "neutral" | "brand";
}

export interface ThemeToneTokens {
	alert?: {
		/** `'tinted'` paints the whole card in the severity tint (`--ca-alert-tint`). @default follows the theme's `look`: tinted, or quiet with `look: "calm"` */
		tone?: "quiet" | "tinted";
	};
	tabs?: {
		/** `'brand'` fills the active pill tab with the brand (`--ca-tabs-brand`). @default follows `look` */
		tone?: "neutral" | "brand";
	};
	shell?: {
		/** `'brand'` marks the current place (rail, panel, bottom and top bar, docs navigation) in the brand (`--ca-nav-brand`). @default follows `look` */
		tone?: "neutral" | "brand";
	};
}

/** `components.<name>.tone` to its custom property. Only what is set. */
export function toneTokens(out: Record<string, string>, c: ComponentTokens): void {
	const set = (name: string, tone: string | undefined, full = "brand") => {
		if (tone) out[name] = tone === full ? "100%" : "0%";
	};
	set("--ca-btn-secondary-brand", c.button?.tone);
	set("--ca-alert-tint", c.alert?.tone, "tinted");
	set("--ca-avatar-palette", c.avatar?.tone, "palette");
	set("--ca-tabs-brand", c.tabs?.tone);
	set("--ca-seg-brand", c.segmented?.tone);
	set("--ca-nav-brand", c.shell?.tone);
}
