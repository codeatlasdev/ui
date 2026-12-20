// ─── Social cards from JSX/element trees: satori + resvg ─────────────────────
// `@codeatlasdev/ui/seo/og`. Renders an element tree (what JSX compiles to) to a 1200x630 PNG with no
// browser. `satori` and `@resvg/resvg-js` are optional peers, imported only when `renderOgCard` runs.
// Fonts are embedded as glyph outlines in the SVG satori produces and resvg never loads system fonts,
// so the same card renders byte for byte on any machine. (`./seo` has the browser-based `ogImageRoute`.)
import type { SeoOpenGraph } from "./props.js";

/** A node of the template: `{ type: "div", props: { style, children } }`, the shape JSX produces. */
export interface OgNode {
	type: string;
	props: { style?: Record<string, string | number>; children?: unknown; [prop: string]: unknown };
}

/** Builds an `OgNode` without a JSX runtime: `h("div", { style }, "text", h("span", null, "more"))`. */
export function h(
	type: string,
	props: Omit<OgNode["props"], "children"> | null,
	...children: unknown[]
): OgNode {
	const only = children.length === 1 ? children[0] : children;
	return { type, props: children.length ? { ...props, children: only } : { ...props } };
}

/** A font to embed: TTF, OTF or WOFF bytes (not WOFF2). */
export interface OgFont {
	/** The `fontFamily` the template uses. */
	name: string;
	data: ArrayBuffer | Uint8Array;
	weight?: 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900;
	style?: "normal" | "italic";
}

export interface RenderOgCardOptions {
	template: OgNode;
	/** At least one: there is no system-font fallback. */
	fonts: OgFont[];
	/** @default 1200 */
	width?: number;
	/** @default 630 */
	height?: number;
	/**
	 * Loads a peer by package name. @default `(name) => import(name)`. Pass your own where a bundler
	 * cannot resolve a computed dynamic import (`(n) => n === "satori" ? import("satori") : import("@resvg/resvg-js")`).
	 */
	load?: (name: string) => Promise<unknown>;
}

type Satori = (
	node: OgNode,
	o: { width: number; height: number; fonts: unknown[] }
) => Promise<string>;
type ResvgCtor = new (
	svg: string,
	o: { fitTo: { mode: "width"; value: number }; font: { loadSystemFonts: boolean } }
) => { render: () => { asPng: () => Uint8Array } };

async function peer<T>(
	load: (name: string) => Promise<unknown>,
	name: string,
	pick: string
): Promise<T> {
	try {
		const m = (await load(name)) as Record<string, unknown>;
		const found =
			(m.default as Record<string, unknown> | undefined)?.[pick] ?? m[pick] ?? m.default;
		if (typeof found !== "function") throw new Error(`"${name}" exports no ${pick}`);
		return found as T;
	} catch (cause) {
		throw new Error(
			`[ca-ui] renderOgCard needs the optional peer dependency "${name}": install it (bun add ${name}) to render social cards`,
			{ cause }
		);
	}
}

/** Renders `template` to a PNG (1200x630 unless `width`/`height` say otherwise). */
export async function renderOgCard(o: RenderOgCardOptions): Promise<Uint8Array> {
	if (!o.fonts?.length)
		throw new Error(
			"[ca-ui] renderOgCard: pass at least one font in `fonts` (TTF, OTF or WOFF bytes); there is no system-font fallback"
		);
	const width = o.width ?? 1200;
	const height = o.height ?? 630;
	const load = o.load ?? ((name: string) => import(/* @vite-ignore */ name));
	const satori = await peer<Satori>(load, "satori", "default");
	const Resvg = await peer<ResvgCtor>(load, "@resvg/resvg-js", "Resvg");
	const svg = await satori(o.template, { width, height, fonts: o.fonts });
	return new Resvg(svg, {
		fitTo: { mode: "width", value: width },
		font: { loadSystemFonts: false },
	})
		.render()
		.asPng();
}

export interface OgCardTemplateOptions {
	title: string;
	description?: string;
	/** Small label above the title. */
	eyebrow?: string;
	siteName: string;
	/** Literal `#rrggbb` colors, usually `resolveBrand(theme).dark`. */
	colors: { ink: string; spark: string; surface: string };
	/** `fontFamily` of the embedded font. @default "Inter" */
	fontFamily?: string;
}

/**
 * A ready social-card template. Title and description are clamped (2 and 3 lines, ending in an
 * ellipsis), so any length stays inside the card.
 */
export function ogCardTemplate(o: OgCardTemplateOptions): OgNode {
	const { ink, spark, surface } = o.colors;
	const text = (style: Record<string, string | number>, s: string) =>
		h("div", { style: { display: "block", ...style } }, s);
	return h(
		"div",
		{
			style: {
				display: "flex",
				flexDirection: "column",
				justifyContent: "space-between",
				width: "100%",
				height: "100%",
				padding: "72px 80px",
				background: surface,
				color: ink,
				fontFamily: o.fontFamily ?? "Inter",
				borderLeft: `16px solid ${spark}`,
			},
		},
		text({ fontSize: 36, fontWeight: 700, lineClamp: 1 }, o.siteName),
		h(
			"div",
			{ style: { display: "flex", flexDirection: "column" } },
			o.eyebrow
				? text(
						{
							fontSize: 28,
							fontWeight: 700,
							color: spark,
							letterSpacing: 2,
							marginBottom: 20,
							lineClamp: 1,
						},
						o.eyebrow.toUpperCase()
					)
				: null,
			text({ fontSize: 76, lineHeight: 1.1, fontWeight: 700, lineClamp: 2 }, o.title),
			o.description
				? text(
						{ fontSize: 34, lineHeight: 1.35, marginTop: 24, opacity: 0.78, lineClamp: 3 },
						o.description
					)
				: null
		)
	);
}

export interface OgTagsInput {
	/** Absolute `https://` URL of the rendered card. */
	url: string;
	alt?: string;
	/** @default 1200 */
	width?: number;
	/** @default 630 */
	height?: number;
	/** @default "image/png" */
	type?: string;
}

/**
 * The `og` prop of `<Seo>` / `seoTags` for a card: `<Seo og={ogTags({ url })} />` emits `og:image` and
 * `twitter:image`. Throws unless `url` is an absolute `https://` URL, which crawlers require.
 */
export function ogTags(c: OgTagsInput): SeoOpenGraph {
	let ok = false;
	try {
		const u = new URL(c.url);
		ok = u.protocol === "https:" && u.hostname !== "";
	} catch {}
	if (!ok)
		throw new Error(`[ca-ui] ogTags: og:image must be an absolute https URL, got "${c.url}"`);
	return {
		image: c.url,
		imageType: c.type ?? "image/png",
		imageWidth: c.width ?? 1200,
		imageHeight: c.height ?? 630,
		...(c.alt ? { imageAlt: c.alt } : {}),
	};
}
