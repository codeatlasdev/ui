// ─── A page's own browser-chrome color (#1838) ───────────────────────────────
// `<Seo themeColor>` / `seoHead({ themeColor })` emit one `<meta name="theme-color">` that carries
// the value of each scheme. Every client writer (the init script, `colorScheme`, `chromeSync`, the
// Astro `<ClientRouter />` swap) gives that meta the value of the resolved scheme and removes any
// other theme-color meta (the browser uses the first one), instead of the preset or sampled color.

/** One color for both schemes, or one per scheme. */
export type PageThemeColor = string | { light: string; dark: string };

/** Attribute holding the light-scheme value of the page's meta. */
export const PAGE_LIGHT_ATTR = "data-ca-light";
/** Attribute holding the dark-scheme value of the page's meta; it also marks the meta as the page's. */
export const PAGE_DARK_ATTR = "data-ca-dark";
/** The page's theme-color meta. */
export const PAGE_META = `meta[name="theme-color"][${PAGE_DARK_ATTR}]`;
/** Every other theme-color meta: the preset's, the sampled one, a previous page's. */
export const OTHER_META = `meta[name="theme-color"]:not([${PAGE_DARK_ATTR}])`;
/** The page's meta in server HTML, as `seoMeta` writes it; `headFirst` moves it ahead of the init script. */
export const PAGE_META_TAG = new RegExp(
	`<meta name="theme-color"[^>]*\\s${PAGE_DARK_ATTR}="[^"]*"[^>]*>`
);

/** Attributes of the page's meta; `content` starts at the light value, the client corrects it. */
export function pageThemeColorAttrs(color: PageThemeColor): Record<string, string> {
	const { light, dark } = typeof color === "string" ? { light: color, dark: color } : color;
	return { name: "theme-color", content: light, [PAGE_LIGHT_ATTR]: light, [PAGE_DARK_ATTR]: dark };
}

/** The one client writer of `<meta name="theme-color">`: the page's value when it set one, `color` otherwise. */
export function writeThemeColor(color: string | undefined, dark: boolean): void {
	const page = document.querySelector<HTMLMetaElement>(PAGE_META);
	if (page) {
		for (const other of document.querySelectorAll(OTHER_META)) other.remove();
		const value = page.getAttribute(dark ? PAGE_DARK_ATTR : PAGE_LIGHT_ATTR);
		if (value && page.content !== value) page.content = value;
		return;
	}
	if (!color) return;
	let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
	if (!meta) {
		meta = document.createElement("meta");
		meta.name = "theme-color";
		document.head.appendChild(meta);
	}
	if (meta.content !== color) meta.content = color;
}
