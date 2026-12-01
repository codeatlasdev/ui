/**
 * Brand assets from one mark: `@codeatlasdev/ui/vite` (`caBrandPlugin`, `generateBrand`).
 *
 * A mark is an SVG with two placeholders, `{{ink}}` (outline color) and `{{spark}}` (accent), and no
 * literal color. Every consumer substitutes them: the in-page logo with `var(--ca-*)`, the favicon
 * and icons with sRGB hex resolved from the theme. A color change in the theme therefore reaches
 * the browser tab, the home-screen icon and the social card without anyone redrawing anything.
 *
 * Output names carry a hash of the *inputs* (mark, resolved colors, sizes), never of the rendered
 * bytes: rasterizers differ between machines, inputs do not. A changed input renames the file, so
 * `/brand/*` can be served `immutable`.
 *
 * `@resvg/resvg-js` (PNG) and `png-to-ico` (ICO) are optional peers, imported only when
 * `generateBrand` runs.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import type * as ResvgModule from "@resvg/resvg-js";
import type * as PngToIcoModule from "png-to-ico";
import type { Plugin } from "vite";
import { type BrandDefinition, brandMarkSvg } from "./brand-model.js";
import { defaultPresetTokens, defineTheme } from "./theme/define.js";
import type { ThemeOptions } from "./theme-script.js";
import { oklchToHex } from "./utils/palette-generator.js";

/** Literal sRGB colors of one scheme. */
export interface BrandColors {
	/** Outline color (`--ca-text-primary`). */
	ink: string;
	/** Accent color (`--ca-brand-main`). */
	spark: string;
	/** Page background (`--ca-surface-base`); fills opaque icons. */
	surface: string;
}

export interface ResolvedBrand {
	light: BrandColors;
	dark: BrandColors;
}

const HEX = /^#[0-9a-f]{6}$/i;
const toHex = (c: string) => (HEX.test(c) ? c.toLowerCase() : oklchToHex(c));

/** A user-given tint as `#rrggbb`: `#rgb`, `#rrggbb` or `oklch(L C H)`. Anything else throws. */
function tintHex(tint: string): string {
	const t = tint.trim();
	const short = t.match(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/i);
	if (short) return toHex(`#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`);
	if (HEX.test(t) || /^oklch\(/.test(t)) return toHex(t);
	throw new Error(
		`[codeatlasdev/ui] brand tint (caBrandPlugin devTint) must be #rgb, #rrggbb or oklch(L C H), got "${tint}"`
	);
}

/** The whole mark (ink and spark) in one color, in both schemes; the surface stays. */
function tinted(brand: ResolvedBrand, tint: string | undefined): ResolvedBrand {
	if (tint === undefined) return brand;
	const c = tintHex(tint);
	return {
		light: { ...brand.light, ink: c, spark: c },
		dark: { ...brand.dark, ink: c, spark: c },
	};
}

/** Colors of the theme's default preset in both schemes, as `#rrggbb`. Pure: same theme, same result. */
export function resolveBrand(theme: ThemeOptions = {}): ResolvedBrand {
	const t = defaultPresetTokens(defineTheme(theme));
	const pick = (m: Record<string, string>): BrandColors => ({
		ink: toHex(m["--ca-text-primary"]),
		spark: toHex(m["--ca-brand-main"]),
		surface: toHex(m["--ca-surface-base"]),
	});
	return { light: pick(t.light), dark: pick(t.dark) };
}

/** Fills the `{{ink}}` / `{{spark}}` placeholders of a mark and drops its comments. Throws on a mark with a literal color or with no placeholder at all (a mark of letters only has no `{{spark}}`). */
export function renderMark(mark: string, colors: { ink: string; spark: string }): string {
	if (!mark.includes("{{ink}}") && !mark.includes("{{spark}}"))
		throw new Error("[codeatlasdev/ui] brand mark must contain {{ink}} and {{spark}} placeholders");
	if (/#[0-9a-f]{3,8}\b|oklch\(|rgba?\(|hsla?\(/i.test(mark.replace(/<!--[\s\S]*?-->/g, "")))
		throw new Error(
			"[codeatlasdev/ui] brand mark must not contain literal colors, use {{ink}} / {{spark}}"
		);
	return mark
		.replace(/<!--[\s\S]*?-->\s*/g, "")
		.replaceAll("{{ink}}", colors.ink)
		.replaceAll("{{spark}}", colors.spark);
}

/** The mark as a standalone SVG favicon that follows `prefers-color-scheme`. */
export function faviconSvg(mark: string, brand: ResolvedBrand): string {
	const inner = renderMark(mark, { ink: "var(--ink)", spark: "var(--spark)" });
	const style =
		`<style>:root{--ink:${brand.light.ink};--spark:${brand.light.spark}}` +
		`@media (prefers-color-scheme:dark){:root{--ink:${brand.dark.ink};--spark:${brand.dark.spark}}}</style>`;
	return inner.replace(/(<svg\b[^>]*>)/, `$1${style}`);
}

/** First 10 hex chars of the sha256 of the parts. */
export function brandHash(...parts: string[]): string {
	const h = createHash("sha256");
	for (const p of parts) h.update(p).update("\0");
	return h.digest("hex").slice(0, 10);
}

/** One `<link rel="apple-touch-startup-image">`: the image and the device it is for. */
export interface BrandStartupImage {
	href: string;
	/** `(device-width: 390px) and (device-height: 844px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait) and (prefers-color-scheme: dark)`. */
	media: string;
}

/** Public URLs of the generated assets. `og` is keyed by whatever the caller passed in `ogPages`. */
export interface BrandAssets {
	favicon: string;
	ico: string;
	favicon32: string;
	appleTouch: string;
	icon192: string;
	icon512: string;
	maskable512: string;
	manifest: string;
	/** `purpose: "monochrome"` icon (512): only with `pwa.monochrome`. */
	monochrome512?: string;
	/** iOS startup images with their `media`: only with `pwa.startupImages`. Pass them to `iconLinks`. */
	startup?: BrandStartupImage[];
	/** Input hash shared by every icon; changes when the mark, the colors or the sizes change. */
	hash: string;
}

/** An icon of a shortcut. */
export interface BrandManifestIcon {
	src: string;
	sizes: string;
	type?: string;
	purpose?: "any" | "maskable" | "monochrome";
}

/** An entry of the long-press / right-click menu of the installed app. */
export interface BrandShortcut {
	name: string;
	/** A path inside `scope`, query allowed (`/orders?source=pwa`). */
	url: string;
	short_name?: string;
	description?: string;
	icons?: BrandManifestIcon[];
}

/** An image of the install dialog. */
export interface BrandScreenshot {
	/** Public path of a file that exists in the public directory (`/shots/narrow.png`), or an absolute URL. */
	src: string;
	/** `"540x960"`. */
	sizes: string;
	type?: string;
	/** `narrow` for phones, `wide` for desktop: the install dialog shows each on its own device. */
	form_factor?: "narrow" | "wide";
	label?: string;
	platform?: string;
}

/** Fields of the generated web app manifest beyond `name` and `shortName`. All optional. */
export interface BrandManifestOptions {
	/** Identity of the app, stable across `start_url` changes. @default "/" */
	id?: string;
	/** @default "/" */
	start_url?: string;
	/** @default "/" */
	scope?: string;
	/** @default "standalone" */
	display?: "standalone" | "fullscreen" | "minimal-ui" | "browser";
	/** Display modes to try, in order, before `display` (`["window-controls-overlay", "standalone"]`). */
	display_override?: string[];
	/** What opening a link into the installed app does: `focus-existing` reuses the open window. */
	launch_handler?: { client_mode: LaunchClientMode | LaunchClientMode[] };
	/** Whether links to the scope open in the installed app. */
	handle_links?: "auto" | "preferred" | "not-preferred";
	shortcuts?: BrandShortcut[];
	screenshots?: BrandScreenshot[];
	categories?: string[];
	description?: string;
	/**
	 * The app's routes, as paths (`["/", "/orders"]`). When given, every shortcut must point at one of
	 * them, so a renamed route fails the build instead of shipping a dead shortcut.
	 */
	routes?: string[];
}

type LaunchClientMode = "auto" | "focus-existing" | "navigate-existing" | "navigate-new";

export interface GenerateBrandOptions {
	/** Mark SVG source (placeholders, see module docs). Give this or `brand`, not both. */
	mark?: string;
	/**
	 * The brand as data (`defineBrand`): the mark is drawn from its glyphs, `colors` replace the theme's
	 * ink and spark, and `canvas` fills the icons and the splash images and sets the manifest colors.
	 */
	brand?: BrandDefinition;
	/** What goes beyond the icon set. Each is off by default: an existing build keeps its files and its names. */
	pwa?: BrandPwaOptions;
	theme: ThemeOptions;
	/** Directory that is served as `/brand` (e.g. `public/brand`). Emptied first. */
	outDir: string;
	/** URL prefix of `outDir`. @default "/brand" */
	base?: string;
	/** Web app manifest fields. */
	name?: string;
	shortName?: string;
	/**
	 * Draws the whole mark (ink and spark) in this one color, in both schemes, in every icon:
	 * `#rgb`, `#rrggbb` or `oklch(L C H)`. Part of the hash, so every file is renamed. What
	 * `caBrandPlugin`'s `devTint` passes under `vite dev`; leave it out of production output.
	 */
	tint?: string;
	/**
	 * More manifest fields: `id`, `shortcuts`, `screenshots`, `launch_handler`... Shortcut URLs are
	 * checked against `scope` (and `routes` when given) and screenshot files against the public
	 * directory (`outDir` without `base`) before anything is written; a failure throws.
	 */
	manifest?: BrandManifestOptions;
}

/** Extra output of `generateBrand`. */
export interface BrandPwaOptions {
	/**
	 * One iOS startup image per device (22 portrait sizes, `IOS_STARTUP_SIZES`) in light and dark, with the
	 * `media` that picks it (`assets.startup`; `iconLinks({ ..., startup })` writes the links). Without
	 * them iOS shows a white screen while a home-screen app opens.
	 */
	startupImages?: boolean;
	/** A `purpose: "monochrome"` 512 icon in the manifest (the mark in one color, transparent), which the OS tints. */
	monochrome?: boolean;
	/**
	 * `apple-touch-icon.png` and `apple-touch-icon-precomposed.png` in the public directory (`outDir`
	 * without `base`), the paths iOS asks for when a page has no link. Overwritten at every build; ignore them in git.
	 */
	rootAliases?: boolean;
}

/** Portrait `[width, height, pixel ratio]` of every iPhone and iPad screen, in CSS points. */
export const IOS_STARTUP_SIZES: readonly (readonly [number, number, number])[] = [
	[320, 568, 2],
	[375, 667, 2],
	[414, 736, 3],
	[375, 812, 3],
	[414, 896, 2],
	[414, 896, 3],
	[390, 844, 3],
	[428, 926, 3],
	[393, 852, 3],
	[430, 932, 3],
	[402, 874, 3],
	[440, 956, 3],
	[420, 912, 3],
	[768, 1024, 2],
	[744, 1133, 2],
	[810, 1080, 2],
	[820, 1180, 2],
	[834, 1112, 2],
	[834, 1194, 2],
	[834, 1210, 2],
	[1024, 1366, 2],
	[1032, 1376, 2],
];

const SIZES = [16, 32, 48] as const;

/**
 * Render options for one PNG. resvg loads every system font on each construction by default
 * (~450 ms per render on Windows); a mark drawn with paths needs none, so fonts load only when the
 * SVG has text (#120).
 */
export function resvgOptions(svg: string, size: number) {
	return {
		fitTo: { mode: "width" as const, value: size },
		font: { loadSystemFonts: /<text\b/.test(svg) },
	};
}

type PlanInput = Pick<
	GenerateBrandOptions,
	"mark" | "brand" | "pwa" | "theme" | "base" | "name" | "shortName" | "tint" | "manifest"
>;

/** The theme's colors with the definition's literal ink/spark and its canvas on top. */
function withDefinition(resolved: ResolvedBrand, def: BrandDefinition | undefined): ResolvedBrand {
	if (!def) return resolved;
	const scheme = (s: keyof ResolvedBrand): BrandColors => ({
		...resolved[s],
		...def.colors[s],
		surface: def.canvas[s],
	});
	return { light: scheme("light"), dark: scheme("dark") };
}

/** One iOS startup image: what to draw (`pixelWidth` x `pixelHeight`, in `scheme`) and the `<link>` that picks it. */
export interface StartupImageEntry extends BrandStartupImage {
	/** Device width in CSS points. */
	width: number;
	/** Device height in CSS points. */
	height: number;
	/** Device pixel ratio. */
	ratio: number;
	scheme: "light" | "dark";
	pixelWidth: number;
	pixelHeight: number;
	/** File name inside `outDir`. */
	name: string;
}

/**
 * Every startup image of a brand, light then dark, one per `IOS_STARTUP_SIZES` entry: sizes, names and the
 * `media` of each link. Pure (no rendering), so it is what the output names and `assets.startup` come from.
 */
export function startupImagePlan(hash: string, url: (name: string) => string): StartupImageEntry[] {
	return (["light", "dark"] as const).flatMap((scheme) =>
		IOS_STARTUP_SIZES.map(([width, height, ratio]) => {
			const name = `startup-${width}x${height}-${ratio}x-${scheme}.${hash}.png`;
			return {
				width,
				height,
				ratio,
				scheme,
				pixelWidth: width * ratio,
				pixelHeight: height * ratio,
				name,
				href: url(name),
				media: `(device-width: ${width}px) and (device-height: ${height}px) and (-webkit-device-pixel-ratio: ${ratio}) and (orientation: portrait) and (prefers-color-scheme: ${scheme})`,
			};
		})
	);
}

/** Everything that decides the output names, without rendering: shared by `generateBrand` and `brandUrls`. */
function plan(o: PlanInput) {
	const base = (o.base ?? "/brand").replace(/\/$/, "");
	if ((o.mark === undefined) === (o.brand === undefined))
		throw new Error(
			"[codeatlasdev/ui] brand: give `mark` (an SVG) or `brand` (defineBrand), not both and not neither"
		);
	// A tint replaces the colors the hash covers, so a tinted set never shares a name with the real one.
	const brand = tinted(withDefinition(resolveBrand(o.theme), o.brand), o.tint);
	const scheme: keyof ResolvedBrand =
		defineTheme(o.theme).defaultScheme === "light" ? "light" : "dark";
	const source = o.brand ? brandMarkSvg(o.brand) : (o.mark as string);
	// resvg and standalone SVG files need the namespace; inline use in HTML does not.
	const mark = /<svg\b[^>]*\bxmlns=/.test(source)
		? source
		: source.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
	renderMark(mark, brand.light); // validates the placeholders and rejects literal colors
	const hash = brandHash(
		mark,
		JSON.stringify(brand),
		scheme,
		JSON.stringify(SIZES),
		o.name ?? "",
		o.shortName ?? "",
		// Only when set: a build without the option keeps the names it always had.
		...(o.manifest ? [JSON.stringify(o.manifest)] : []),
		...(o.brand ? [JSON.stringify(o.brand.tile)] : []),
		...(o.pwa ? [JSON.stringify(o.pwa)] : [])
	);
	const url = (name: string) => `${base}/${name}`;
	const assets: BrandAssets = {
		favicon: url(`favicon.${hash}.svg`),
		ico: url(`favicon.${hash}.ico`),
		favicon32: url(`favicon-32.${hash}.png`),
		appleTouch: url(`apple-touch-icon.${hash}.png`),
		icon192: url(`icon-192.${hash}.png`),
		icon512: url(`icon-512.${hash}.png`),
		maskable512: url(`maskable-512.${hash}.png`),
		manifest: url(`manifest.${hash}.webmanifest`),
		...(o.pwa?.monochrome && { monochrome512: url(`monochrome-512.${hash}.png`) }),
		...(o.pwa?.startupImages && {
			startup: startupImagePlan(hash, url).map(({ href, media }) => ({ href, media })),
		}),
		hash,
	};
	const tile = o.brand?.tile ?? { inset: 0.14, maskableInset: 0.2 };
	return { mark, brand, scheme, hash, assets, url, tile };
}

/**
 * The URLs `generateBrand` will write, computed from the inputs alone (no rasterizer, no files).
 * Names depend on a hash of the inputs, so this is cheap and exact.
 */
export function brandUrls(o: PlanInput): BrandAssets {
	return plan(o).assets;
}

/** Optional peers with a native binary: never bundled, always resolved by Node at runtime. */
const NATIVE_PEERS = ["@resvg/resvg-js", "png-to-ico"] as const;

/**
 * Loads an optional peer at runtime. The specifier is a variable on purpose (the documented exception
 * to static imports): a literal `import("@resvg/resvg-js")` makes Rolldown follow the call into the
 * `.node` binary as soon as any SSR graph reaches this module, e.g. through `designStyle` (#184).
 */
async function optionalPeer<T>(name: (typeof NATIVE_PEERS)[number]): Promise<T> {
	try {
		return (await import(/* @vite-ignore */ name)) as T;
	} catch (e) {
		return missing(name, e);
	}
}

/** Throws when a shortcut leaves the scope or the routes, or a screenshot is missing or would be wiped with `outDir`. */
function checkManifest(m: BrandManifestOptions, o: { outDir: string; base: string }) {
	const scope = m.scope ?? "/";
	for (const sc of m.shortcuts ?? []) {
		const u = new URL(sc.url, "https://app.invalid");
		const path = u.pathname;
		if (u.origin !== "https://app.invalid" || !sc.url.startsWith("/") || !path.startsWith(scope))
			throw new Error(
				`[codeatlasdev/ui] manifest shortcut "${sc.name}": url "${sc.url}" must be a path inside the scope "${scope}"`
			);
		if (m.routes && !m.routes.includes(path))
			throw new Error(
				`[codeatlasdev/ui] manifest shortcut "${sc.name}": url "${sc.url}" is not one of the app's routes (${m.routes.join(", ")})`
			);
	}
	const publicDir = publicDirOf(o.outDir, o.base);
	for (const sh of m.screenshots ?? []) {
		if (/^[a-z][a-z0-9+.-]*:/i.test(sh.src)) continue;
		if (sh.src === o.base || sh.src.startsWith(`${o.base}/`))
			throw new Error(
				`[codeatlasdev/ui] manifest screenshot "${sh.src}" is inside outDir, which is emptied before the build: keep screenshots outside "${o.base}"`
			);
		if (!existsSync(join(publicDir, sh.src.split(/[?#]/)[0])))
			throw new Error(
				`[codeatlasdev/ui] manifest screenshot "${sh.src}" does not exist in ${publicDir}`
			);
	}
}

/** The directory the site serves from `/`: `outDir` is `<public>/<base>`, so strip the base. */
function publicDirOf(outDir: string, base: string) {
	const baseSegments = base.split("/").filter(Boolean).length;
	return resolve(outDir, ...Array(baseSegments).fill(".."));
}

/** A rendered mark placed in a square of `side` at `x`, `y`: a nested `<svg>` that keeps the mark's own viewBox. */
function placed(rendered: string, x: number, y: number, side: number) {
	const body = rendered.replace(/^[\s\S]*?<svg\b[^>]*>|<\/svg>\s*$/g, "");
	const vb = (rendered.match(/viewBox="([^"]+)"/)?.[1] ?? "0 0 32 32").split(/\s+/).map(Number);
	return `<svg x="${x}" y="${y}" width="${side}" height="${side}" viewBox="${vb.join(" ")}">${body}</svg>`;
}

/**
 * The mark centered on a square of `size`: `inset` is the fraction of the canvas left empty on each side.
 * Without a `surface` the square is transparent (the monochrome icon).
 */
export function tileSvg(rendered: string, size: number, inset: number, surface?: string): string {
	const side = size * (1 - inset * 2);
	return (
		`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">` +
		(surface ? `<rect width="${size}" height="${size}" fill="${surface}"/>` : "") +
		`${placed(rendered, size * inset, size * inset, side)}</svg>`
	);
}

/** Share of the shorter side a startup image gives the mark. */
const STARTUP_MARK = 0.3;

/** An iOS startup image: the canvas color with the mark in the middle. */
export function startupImageSvg(rendered: string, width: number, height: number, surface: string) {
	const side = Math.round(Math.min(width, height) * STARTUP_MARK);
	return (
		`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
		`<rect width="${width}" height="${height}" fill="${surface}"/>` +
		`${placed(rendered, (width - side) / 2, (height - side) / 2, side)}</svg>`
	);
}

/**
 * Writes `favicon.<h>.svg`, `favicon.<h>.ico` (16/32/48), `favicon-32.<h>.png`, `apple-touch-icon.<h>.png`
 * (180, opaque), `icon-192/512.<h>.png`, `maskable-512.<h>.png` and `manifest.<h>.webmanifest`; with
 * `pwa`, also `monochrome-512.<h>.png`, `startup-<w>x<h>-<ratio>x-<scheme>.<h>.png` and the root
 * `apple-touch-icon*.png`. Needs the optional peers `@resvg/resvg-js` and `png-to-ico`.
 */
export async function generateBrand(o: GenerateBrandOptions): Promise<BrandAssets> {
	const [{ Resvg }, { default: pngToIco }] = await Promise.all([
		optionalPeer<typeof ResvgModule>("@resvg/resvg-js"),
		optionalPeer<typeof PngToIcoModule>("png-to-ico"),
	]);
	const { mark, brand, scheme, hash, assets, url, tile } = plan(o);
	const extra = o.manifest;
	const base = (o.base ?? "/brand").replace(/\/$/, "");
	if (extra) checkManifest(extra, { outDir: resolve(o.outDir), base });
	const light = renderMark(mark, brand.light);
	const dark = renderMark(mark, brand.dark);

	const png = (svg: string, size: number) =>
		new Resvg(svg, resvgOptions(svg, size)).render().asPng();
	/** Transparent PNG of the mark alone (favicon sizes). */
	const bare = (size: number) =>
		png(light.replace(/<svg\b/, `<svg width="${size}" height="${size}"`), size);

	const outDir = resolve(o.outDir);
	rmSync(outDir, { recursive: true, force: true });
	mkdirSync(outDir, { recursive: true });
	const appleTouch = png(tileSvg(light, 180, tile.inset, brand.light.surface), 180);
	const files: Record<string, Uint8Array | string> = {
		[`favicon.${hash}.svg`]: faviconSvg(mark, brand),
		[`favicon.${hash}.ico`]: await pngToIco(SIZES.map((s) => Buffer.from(bare(s)))),
		[`favicon-32.${hash}.png`]: bare(32),
		[`apple-touch-icon.${hash}.png`]: appleTouch,
		[`icon-192.${hash}.png`]: png(tileSvg(light, 192, tile.inset, brand.light.surface), 192),
		[`icon-512.${hash}.png`]: png(tileSvg(light, 512, tile.inset, brand.light.surface), 512),
		// Maskable: content inside the central 80% safe zone (W3C maskable icon spec).
		[`maskable-512.${hash}.png`]: png(
			tileSvg(light, 512, tile.maskableInset, brand.light.surface),
			512
		),
	};
	if (o.pwa?.monochrome) {
		const one = renderMark(mark, { ink: "#000000", spark: "#000000" });
		files[`monochrome-512.${hash}.png`] = png(tileSvg(one, 512, tile.maskableInset), 512);
	}
	if (o.pwa?.startupImages)
		for (const e of startupImagePlan(hash, url)) {
			const svg = startupImageSvg(
				e.scheme === "light" ? light : dark,
				e.pixelWidth,
				e.pixelHeight,
				brand[e.scheme].surface
			);
			files[e.name] = png(svg, e.pixelWidth);
		}
	// One color per manifest field (the spec has no per-scheme variant): the default scheme's, with
	// `system` counting as dark, the same rule `manifest()` follows. `id` pins the app identity so a
	// later `start_url` change does not install a second copy.
	const surface = brand[scheme].surface;
	const manifest = {
		id: extra?.id ?? "/",
		name: o.name ?? o.brand?.name,
		short_name: o.shortName ?? o.name ?? o.brand?.name,
		...(extra?.description && { description: extra.description }),
		start_url: extra?.start_url ?? "/",
		scope: extra?.scope ?? "/",
		display: extra?.display ?? "standalone",
		...(extra?.display_override && { display_override: extra.display_override }),
		...(extra?.launch_handler && { launch_handler: extra.launch_handler }),
		...(extra?.handle_links && { handle_links: extra.handle_links }),
		...(extra?.categories && { categories: extra.categories }),
		background_color: surface,
		theme_color: surface,
		...(extra?.shortcuts && { shortcuts: extra.shortcuts }),
		...(extra?.screenshots && { screenshots: extra.screenshots }),
		icons: [
			{ src: url(`icon-192.${hash}.png`), sizes: "192x192", type: "image/png" },
			{ src: url(`icon-512.${hash}.png`), sizes: "512x512", type: "image/png" },
			{
				src: url(`maskable-512.${hash}.png`),
				sizes: "512x512",
				type: "image/png",
				purpose: "maskable",
			},
			...(assets.monochrome512
				? [
						{
							src: assets.monochrome512,
							sizes: "512x512",
							type: "image/png",
							purpose: "monochrome",
						},
					]
				: []),
		],
	};
	files[`manifest.${hash}.webmanifest`] = JSON.stringify(manifest, null, "\t");
	for (const [name, data] of Object.entries(files)) writeFileSync(join(outDir, name), data);
	if (o.pwa?.rootAliases) {
		const root = publicDirOf(outDir, base);
		for (const name of ["apple-touch-icon.png", "apple-touch-icon-precomposed.png"])
			writeFileSync(join(root, name), appleTouch);
	}

	return assets;
}

function missing(pkg: string, cause: unknown): never {
	throw new Error(
		`[codeatlasdev/ui] caBrandPlugin needs the optional peer dependency "${pkg}": bun add -d ${pkg}`,
		{
			cause,
		}
	);
}

export interface CaBrandPluginOptions {
	/** Path to the mark SVG, relative to the project root. Ignored when `brand` is given. @default "src/brand/mark.svg" */
	mark?: string;
	/** The brand as data (`defineBrand` from `@codeatlasdev/ui/brand`): replaces the mark file. */
	brand?: BrandDefinition;
	/** iOS startup images, a monochrome icon and the root `apple-touch-icon.png`; see `BrandPwaOptions`. */
	pwa?: BrandPwaOptions;
	/** The same `ThemeOptions` passed to `caThemePlugin`. */
	theme?: ThemeOptions;
	/** Directory served as `/brand`. @default "static/brand" (SvelteKit); use "public/brand" for Vite and Astro. */
	outDir?: string;
	/** URL prefix. @default "/brand" */
	base?: string;
	/** Where the asset URLs are written as a TypeScript module. @default "src/generated/brand.ts" */
	manifestFile?: string;
	name?: string;
	shortName?: string;
	/** More fields of the generated web app manifest: `id`, `shortcuts`, `screenshots`, `launch_handler`, `handle_links`, `display_override`, `categories`. See `BrandManifestOptions`. */
	manifest?: BrandManifestOptions;
	/**
	 * `vite dev` only: draws the mark in this one color (`#rgb`, `#rrggbb` or `oklch(L C H)`) in the
	 * favicon and every icon, so apps open side by side in dev have tabs you can tell apart.
	 * `vite build`, `vite preview` and `codeatlas-ui brand` ignore it: their output is the untinted
	 * set, byte for byte.
	 */
	devTint?: string;
}

function writeBrandModule(file: string, assets: BrandAssets) {
	mkdirSync(dirname(file), { recursive: true });
	writeFileSync(
		file,
		`// Generated by caBrandPlugin / \`codeatlas-ui brand\`. Do not edit or commit.\nexport const brand = ${JSON.stringify(assets, null, "\t")} as const;\n`
	);
}

/**
 * Reads the mark and options relative to `root`; `null` (after a warning) when the mark file is
 * missing. `tint` is passed explicitly, never read from `options.devTint`: only the dev server tints.
 */
function brandInputs(root: string, options: CaBrandPluginOptions, tint?: string) {
	const common = {
		theme: options.theme ?? {},
		base: options.base,
		name: options.name,
		shortName: options.shortName,
		manifest: options.manifest,
		pwa: options.pwa,
		tint,
		outDir: resolve(root, options.outDir ?? "static/brand"),
		moduleFile: resolve(root, options.manifestFile ?? "src/generated/brand.ts"),
	};
	if (options.brand) return { ...common, brand: options.brand, mark: undefined };
	const markFile = resolve(root, options.mark ?? "src/brand/mark.svg");
	if (!existsSync(markFile)) {
		console.warn(`\n[codeatlasdev/ui] caBrandPlugin: no mark at ${markFile}; skipped.\n`);
		return null;
	}
	return { ...common, brand: undefined, mark: readFileSync(markFile, "utf8") };
}

async function render(root: string, options: CaBrandPluginOptions, tint?: string) {
	const i = brandInputs(root, options, tint);
	if (!i) return false;
	writeBrandModule(i.moduleFile, await generateBrand(i));
	return true;
}

/**
 * Renders the whole set and writes the module, outside Vite: what `codeatlas-ui brand` runs, for a
 * type-check-only job on a fresh clone. Returns `false` when the mark file is missing. Ignores
 * `devTint`: this is production output.
 */
export async function runBrand(root: string, options: CaBrandPluginOptions): Promise<boolean> {
	return render(root, options);
}

/**
 * Vite plugin. As soon as the config resolves (dev server, build, and any tool that loads the Vite
 * config) it writes `src/generated/brand.ts` exporting `brand: BrandAssets`: the URLs depend only on a
 * hash of the inputs, so no rendering is needed and the module type-checks before the first build.
 * At build start (and dev server start) it renders the favicon set. `svelte-kit sync` and
 * `svelte-check` do not load Vite plugins: run `bunx @codeatlasdev/ui brand` first in a job that only
 * type-checks. Add `outDir` and the generated module to `.gitignore`: nothing it writes is meant to be committed.
 * Warns and does nothing when the mark file is missing. Under `vite dev` a `devTint` draws the
 * set in that color, under its own hash; every other command writes the untinted set.
 */
export function caBrandPlugin(options: CaBrandPluginOptions = {}): Plugin {
	let root = "";
	let tint: string | undefined;
	return {
		name: "codeatlasdev-ui:brand",
		config(_config, env) {
			// `vite preview` also runs as "serve": it serves the build, so it must name the build's files.
			tint = env.command === "serve" && !env.isPreview ? options.devTint : undefined;
			// Belt and braces for #184: the specifiers below are already opaque to bundlers, but an app
			// that bundles the SSR graph must never try to inline these native packages.
			return { ssr: { external: [...NATIVE_PEERS] } };
		},
		configResolved(config) {
			root = config.root;
			const i = brandInputs(root, options, tint);
			if (i) writeBrandModule(i.moduleFile, brandUrls(i));
		},
		async buildStart() {
			await render(root, options, tint);
		},
	};
}
