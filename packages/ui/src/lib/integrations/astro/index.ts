/**
 * Astro integration for @codeatlasdev/ui.
 *
 *   // astro.config.mjs
 *   import svelte from "@astrojs/svelte";
 *   import { caUI } from "@codeatlasdev/ui/astro";
 *   export default defineConfig({ integrations: [svelte(), caUI(theme)] });
 *
 * - Paints the theme before first frame: brand preset CSS + init script are the FIRST children of
 *   `<head>` on every page, ahead of every bundled stylesheet (same output as caThemeHandle for SvelteKit).
 *   Astro renders its own `<style>` tags before `injectScript("head-inline")` scripts, so this is done
 *   by a middleware that rewrites the rendered page (`astro-middleware.js`).
 * - Keeps the theme across `<ClientRouter />` (View Transitions) navigations.
 * - Bundles the ESM-only/extensionless deps for SSR (tanstack table, shiki).
 * - Sends an island only its own component when it is imported from the package root (`islands.ts`), and with
 *   `styles: "used"` a page only the style sheets of the components it imports (`own-files.ts`).
 *
 * Import `@codeatlasdev/ui/styles/global.css` once in your base layout.
 */
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";
import { AUDIT_MODULE, auditHooks } from "../../dev/audit-plugin.js";
import { warnPresetContrast } from "../../theme/contrast-warn.js";
import { defineTheme, SSR_NO_EXTERNAL } from "../../theme/define.js";
import {
	OTHER_META,
	PAGE_DARK_ATTR,
	PAGE_LIGHT_ATTR,
	PAGE_META,
} from "../../theme/page-theme-color.js";
import { type ThemeOptions, themeHead } from "../head/theme-script.js";
import { optionalPeerResolver } from "../optional-peer-resolver.js";
import { ownFiles } from "../own-files.js";
import { islandFiles } from "./islands.js";
import { THEME_PERSIST_SCRIPT } from "./persist-script.js";

/** Virtual module the middleware imports: the markup to put first in `<head>`. */
const HEAD_MODULE = "virtual:codeatlas-ui/head";

/**
 * Markup for the start of `<head>`: font preloads, the theme `<style>`, the init script and the
 * `<ClientRouter />` persistence script. The same pieces `caThemeHandle` emits for SvelteKit, plus
 * the persistence script.
 */
export function astroHead(options: ThemeOptions = {}): string {
	return `${themeHead(options)}<script id="ca-theme-persist">${THEME_PERSIST_SCRIPT}</script>`;
}

/**
 * `caUI(theme, { head })`: extra markup (a site's own boot script) placed right after the theme
 * markup, still ahead of every stylesheet. One middleware, one order, no second integration to race.
 */
export interface CaUIAstroOptions {
	head?: string;
	/**
	 * `astro dev` only: the audit overlay (`window.__caAudit`, the panel, `GET /__ca/audit`), as `caThemePlugin`
	 * gives a Vite app. `false` injects and serves nothing. A build never carries it.
	 * @default true
	 */
	audit?: boolean;
	/**
	 * `"used"`: a page links the style sheets of the components it imports. `"all"`: those of every component any page of
	 * the site uses. Stay on `"all"` while your own markup has the class of a component that no file of the page imports
	 * (`<a class="ca-btn">` with no `Button`).
	 * @default "all"
	 */
	styles?: "all" | "used";
}

/** Registers `markup` to be inserted first in `<head>` of every page, ahead of any bundled CSS. */
function headFirstHooks(
	markup: string,
	themeOptions: ThemeOptions,
	{ audit = true, styles = "all" }: CaUIAstroOptions
) {
	return ({
		addMiddleware,
		updateConfig,
		injectScript,
		command,
	}: Parameters<AstroIntegration["hooks"]["astro:config:setup"] & {}>[0]) => {
		const auditing = audit && command === "dev" ? auditHooks() : null;
		if (auditing) injectScript("page", `import ${JSON.stringify(AUDIT_MODULE)};`);
		updateConfig({
			vite: {
				plugins: [
					...(auditing ? [{ name: "@codeatlasdev/ui:audit", ...auditing.hooks }] : []),
					{
						name: "@codeatlasdev/ui:head",
						resolveId: (id) => (id === HEAD_MODULE ? `\0${HEAD_MODULE}` : null),
						// `defaults` is read by the middleware (it runs in the SSR graph, where
						// `colorScheme` lives; this config runs in another one): see `setThemeDefaults`.
						load: (id) =>
							id === `\0${HEAD_MODULE}`
								? `export default ${JSON.stringify(markup)};\nexport const defaults = ${JSON.stringify(themeOptions)};`
								: null,
					},
					{ name: "@codeatlasdev/ui:peers", resolveId: optionalPeerResolver() },
					islandFiles(),
					...(styles === "used" ? [ownFiles()] : []),
				],
				ssr: { noExternal: SSR_NO_EXTERNAL },
			},
		});
		addMiddleware({
			order: "pre",
			entrypoint: fileURLToPath(new URL("./middleware.js", import.meta.url)),
		});
	};
}

/**
 * The theme reaches `caUI` through `astro.config`, outside Vite's asset pipeline: there a `?url` import of a font
 * gives a dev-server path, which the build writes into every page while it copies no file (#1838).
 */
function assertFontSources({ fonts = {} }: ThemeOptions) {
	for (const [role, f] of Object.entries(fonts))
		if (typeof f === "object" && /^\/(@fs|@id|node_modules)\//.test(f.src))
			throw new Error(
				`[codeatlasdev/ui] caUI: fonts.${role}.src "${f.src}" is a Vite dev-server path: the build copies no ` +
					`font and every page requests a missing file. A \`?url\` import in a theme that astro.config ` +
					`loads gives it. Put the woff2 in public/ (public/fonts/x.woff2) and pass src: "/fonts/x.woff2".`
			);
}

/** Astro integration: puts the theme (preset CSS, fonts, init script) FIRST in every page `<head>`, ahead of every stylesheet, so the first paint wears the right theme, and bundles the ESM-only dependencies for SSR. Pass the same `ThemeOptions` as `defineTheme`. */
export function caUI(options: ThemeOptions = {}, own: CaUIAstroOptions = {}): AstroIntegration {
	assertFontSources(options);
	warnPresetContrast(defineTheme(options), "caUI");
	return {
		name: "@codeatlasdev/ui",
		hooks: {
			"astro:config:setup": headFirstHooks(astroHead(options) + (own.head ?? ""), options, own),
		},
	};
}

export { caAeo } from "./aeo.js";
export type { ScrollRestoreOptions } from "../head/first-paint.js";
export { firstPaintGuardHead, scrollRestoreHead } from "../head/first-paint.js";
export type { Paper, PresetDefinition, PresetSizes, SchemeColors } from "../../theme/define.js";
export type { DesignStyleId } from "../../theme/styles.js";
// Recipes are plain data: safe to import from astro.config (no Svelte runes on this path).
export { DESIGN_STYLES, designStyle, mergeTheme } from "../../theme/styles.js";
export type { ThemeOptions };
