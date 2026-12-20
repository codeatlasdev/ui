// The input of `<Seo>` / `seoTags()` / `seoHead()`; `tags.ts` turns it into head tags.
import type { PageThemeColor } from "../theme/page-theme-color.js";

export type { PageThemeColor };

export interface SeoOpenGraph {
	/** @default "website" */
	type?: string;
	/** Absolute image URL, 1200x630. */
	image?: string;
	/** Used when `image` is not set: the site-wide card, passed once from the root layout. */
	defaultImage?: string;
	imageAlt?: string;
	/** @default "image/png" */
	imageType?: string;
	imageWidth?: number;
	imageHeight?: number;
	/** e.g. `"pt_BR"`. */
	locale?: string;
	localeAlternates?: string[];
	siteName?: string;
}

export interface SeoTwitter {
	/** @default "summary_large_image" */
	card?: "summary" | "summary_large_image";
	/** `@handle` of the site. */
	site?: string;
}

export interface SeoProps {
	title: string;
	/** `%s` is replaced by `title`. Skipped when the title already equals the site name. @default "%s" */
	titleTemplate?: string;
	description?: string;
	/** Absolute URL of this page. Required on indexable pages. */
	canonical?: string;
	/** @default "index,follow" */
	robots?: string;
	/** Shorthand for `robots="noindex,nofollow"`. */
	noindex?: boolean;
	/** Translations of this page, including itself and an `x-default` entry. */
	alternates?: { hreflang: string; href: string }[];
	og?: SeoOpenGraph;
	twitter?: SeoTwitter;
	/** One node, an array, or a `graph()` document. */
	jsonLd?: object | object[];
	/** Link to the web app manifest, e.g. `"/manifest.webmanifest"`. */
	manifest?: string;
	/** URL of this page's Markdown twin, e.g. `"/produtos.md"`: emits `<link rel="alternate" type="text/markdown">` for agents. */
	markdown?: string;
	/**
	 * BCP 47 language of the page, e.g. `"pt-BR"`. Sets `og:locale` (`pt_BR`) when `og.locale` is
	 * not given and keeps `<html lang>` in sync on the client. The server-rendered `<html lang>`
	 * belongs in `app.html` (SvelteKit) or the layout's `<html lang>` (Astro).
	 */
	lang?: string;
	/**
	 * This page's browser-chrome color (`<meta name="theme-color">`), e.g. a dark hero's status bar
	 * on a light site: one color, or `{ light, dark }` for the resolved scheme. It wins over the
	 * preset and over the color `chromeSync` samples at the top edge. @default the preset surface
	 */
	themeColor?: PageThemeColor;
}
