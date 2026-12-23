import type { Component, Snippet } from "svelte";

/** Props the library passes to icon components. */
export type IconProps = {
	size?: number | string;
	class?: string;
	"stroke-width"?: number | string;
};

/**
 * Any Svelte 5 icon component accepting {@link IconProps}.
 * Structural, so `@lucide/svelte` icons (and compatible libraries) fit. Data fields (nav items, menu entries)
 * take only this; a component's own `icon` prop is an {@link IconSource}.
 */
export type IconComponent = Component<IconProps>;

/**
 * A component's own `icon` prop: the icon component (`icon={Send}`, sized by the component) or a snippet
 * (`{#snippet icon()}<Send size={18} />{/snippet}`, drawn as written), like the library's other slots (#1807).
 */
export type IconSource = IconComponent | Snippet;

/** Level of a rendered `<h2>`–`<h6>`. `<h1>` is reserved for the page title (`PageShell`). */
export type HeadingLevel = 2 | 3 | 4 | 5 | 6;

/**
 * The size of a drawn mark (`Spinner`, `BrandMark`, `PrintMark`): a name of the kit, a number of pixels, a length with
 * its unit or a token.
 */
export type GlyphSize =
	| "sm"
	| "md"
	| "lg"
	| number
	| `${number}${"px" | "rem" | "em"}`
	| `var(--${string})`;
