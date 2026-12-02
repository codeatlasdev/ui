/**
 * Vite plugins for @codeatlasdev/ui.
 *
 * caThemePlugin  — FOUC prevention. Plain Vite apps: injects the theme head via
 *                  transformIndexHtml. SvelteKit apps: the hook is removed (Kit
 *                  never serves index.html and Kit 3 rejects it); the theme comes
 *                  from caThemeHandle in hooks.server or from src/app.html, and
 *                  the build warns when neither is present.
 *
 * caErrorPlugin  — Warns when +error.svelte / error.html are missing.
 *                  Pass `scaffold: true` to auto-create them once.
 *
 * caServiceWorkerPlugin — Warns when the app's service worker calls skipWaiting() itself instead of
 *                  createAppServiceWorker (it would swap code under an open session).
 *
 * caBrandPlugin  — Renders hashed favicon / apple-touch / manifest icons from one mark SVG and
 *                  the theme (optional peers: @resvg/resvg-js, png-to-ico). See brand.ts.
 *
 *                  In `vite dev` it also serves the audit overlay (`window.__caAudit`, `/__ca/audit`;
 *                  `{ audit: false }` turns it off), and nothing of it reaches a build.
 *
 * Recommended setup for SvelteKit projects:
 *
 *   // vite.config.ts
 *   import { caThemePlugin } from '@codeatlasdev/ui/vite';
 *   export default { plugins: [sveltekit(), caThemePlugin()] };
 *
 *   // src/app.html — add once, commit it:
 *   <head>
 *     <script id="ca-theme-init">THEME_SCRIPT_HERE</script>
 *     ...
 *
 *   // OR src/hooks.server.ts (works without touching app.html):
 *   import { sequence } from '@sveltejs/kit/hooks';
 *   import { caThemeHandle } from '@codeatlasdev/ui/kit';
 *   export const handle = sequence(caThemeHandle());
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";
import { auditHooks } from "./dev/audit-plugin.js";
import { type ErrorHtmlOptions, errorHtml } from "./kit/error-html.js";
import { optionalPeerResolver } from "./optional-peer-resolver.js";
import { warnPresetContrast } from "./theme/contrast.js";
import { defineTheme, SSR_NO_EXTERNAL } from "./theme/define.js";
import { CA_THEME_MARKER, THEME_SCRIPT, type ThemeOptions, themeHead } from "./theme-script.js";

export type {
	BrandAssets,
	BrandColors,
	BrandPwaOptions,
	BrandStartupImage,
	CaBrandPluginOptions,
	GenerateBrandOptions,
	ResolvedBrand,
	StartupImageEntry,
} from "./brand.js";
export {
	brandHash,
	brandUrls,
	caBrandPlugin,
	faviconSvg,
	generateBrand,
	IOS_STARTUP_SIZES,
	renderMark,
	resolveBrand,
	runBrand,
	startupImagePlan,
	startupImageSvg,
} from "./brand.js";
// Node-side build tooling (astro.config, prebuild scripts) cannot import the `seo` barrel: it re-exports
// `Seo.svelte`, which Node does not load. The social-card renderers are plain TypeScript, so re-export them here.
export type { BrowserLike, OgCardOptions } from "./seo/og.js";
export { OG_SIZE, ogCard, renderOgImage } from "./seo/og.js";
export type {
	FontDescriptor,
	FontSpec,
	PresetDefinition,
	PresetSizes,
	ResolvedTheme,
	ThemeDefinition,
} from "./theme/define.js";
export type { DesignStyleId } from "./theme/styles.js";
// Recipes are plain data: a shared theme.ts can use them from vite.config, which Node loads without
// Svelte (the package root and `/kit` cannot be evaluated there).
export { DESIGN_STYLES, designStyle, mergeTheme } from "./theme/styles.js";
export type { ThemeOptions } from "./theme-script.js";
export { CA_THEME_MARKER };
/** Ready-to-paste script tag for src/app.html (default amber/dark theme). */
export const CA_THEME_SCRIPT_TAG = `<script id="${CA_THEME_MARKER}">${THEME_SCRIPT}</script>`;

// ── caThemePlugin ─────────────────────────────────────────────────────────────

export interface CaThemePluginOptions {
	/**
	 * `vite dev` only: injects the audit overlay. It runs the detectors on the page, shows a pill with the count and a
	 * panel (rule, fix, `file:line`, the element outlined), exposes `window.__caAudit` and keeps the findings of each
	 * route at `GET /__ca/audit` for an agent. `false` injects and serves nothing. Production builds never carry it.
	 * @default true
	 */
	audit?: boolean;
}

/**
 * Pass the same options as caThemeHandle so the dev HTML (transformIndexHtml)
 * matches the SSR/prerendered HTML.
 */
export function caThemePlugin(
	options: ThemeOptions = {},
	{ audit = true }: CaThemePluginOptions = {}
): Plugin {
	const head = themeHead(options);
	const auditing = audit ? auditHooks() : null;
	const checkPeers = optionalPeerResolver();
	warnPresetContrast(defineTheme(options), "caThemePlugin");
	let root = "";
	let isBuild = false;

	const plugin: Plugin = {
		...auditing?.hooks,
		// The overlay's virtual module first, else the check of the optional peers.
		async resolveId(source, importer, options) {
			const own = (auditing?.hooks.resolveId as ((id: string) => string | null) | undefined)?.(
				source
			);
			return own ?? checkPeers.call(this, source, importer, options);
		},
		name: "codeatlasdev-ui:theme",
		// "pre" so configResolved runs before SvelteKit inspects plugins (below).
		enforce: "pre",

		// @tanstack/svelte-table ships .svelte imports without extensions and shiki
		// is ESM-only; both must be bundled by Vite instead of Node's SSR resolver.
		config() {
			return {
				ssr: { noExternal: SSR_NO_EXTERNAL },
			};
		},

		configResolved(config) {
			root = config.root;
			isBuild = config.command === "build";
			// SvelteKit never serves index.html: the theme reaches its pages through
			// caThemeHandle (SSR, dev and build). Kit 3 also warns on any plugin that
			// declares transformIndexHtml, so drop the hook in SvelteKit apps and keep
			// it for plain Vite apps.
			if (config.plugins.some((p) => p.name === "vite-plugin-sveltekit-setup")) {
				delete plugin.transformIndexHtml;
			}
		},

		// Dev server: inject on-the-fly. Works because Vite's dev server
		// passes every served HTML through transformIndexHtml.
		transformIndexHtml: {
			order: "pre",
			handler(html) {
				const out = html.includes(CA_THEME_MARKER) ? html : html.replace("<head>", `<head>${head}`);
				const tags = auditing?.tags() ?? [];
				return tags.length ? { html: out, tags } : out;
			},
		},

		// Build: warn if neither hooks.server nor app.html injects the script.
		// We do NOT mutate source files — that creates dirty git state.
		buildStart() {
			if (!isBuild) return;
			for (const name of ["hooks.server.ts", "hooks.server.js"]) {
				const hooksPath = join(root, "src", name);
				if (existsSync(hooksPath) && readFileSync(hooksPath, "utf-8").includes("caThemeHandle")) {
					return;
				}
			}
			const appHtmlPath = join(root, "src", "app.html");
			if (!existsSync(appHtmlPath)) return;
			const html = readFileSync(appHtmlPath, "utf-8");
			if (html.includes(CA_THEME_MARKER)) return;

			console.warn(
				"\n[codeatlasdev/ui] ⚠  FOUC warning: theme script not injected\n" +
					"  transformIndexHtml does not run for SvelteKit prerendered/SSR output.\n" +
					"  Fix — choose one:\n\n" +
					"  A) Add to src/hooks.server.ts (recommended, no app.html changes needed):\n" +
					"     import { sequence } from '@sveltejs/kit/hooks';\n" +
					"     import { caThemeHandle } from '@codeatlasdev/ui/kit';\n" +
					"     export const handle = sequence(caThemeHandle());\n\n" +
					"  B) Add to src/app.html (one-time):\n" +
					`     <head>\n       ${CA_THEME_SCRIPT_TAG}\n       ...\n`
			);
		},
	};
	return plugin;
}

// ── caServiceWorkerPlugin ─────────────────────────────────────────────────────

/** Where SvelteKit reads the worker from: Kit 2 `src/service-worker.ts`, Kit 3 `src/service-worker/index.ts`. */
const SERVICE_WORKER_FILES = [
	"src/service-worker.ts",
	"src/service-worker.js",
	"src/service-worker/index.ts",
	"src/service-worker/index.js",
];

export interface CaServiceWorkerPluginOptions {
	root?: string;
}

/**
 * Vite plugin: at build start, warns when the app's service worker calls `skipWaiting()` on its own. A worker
 * that skips waiting on every install replaces the code of a session that is already open, so a lazy chunk of
 * the old build 404s and a half-filled form meets new code. `createAppServiceWorker`
 * (`@codeatlasdev/ui/offline/worker`) skips waiting only on the first install and when the page asks.
 */
export function caServiceWorkerPlugin(options: CaServiceWorkerPluginOptions = {}): Plugin {
	let root = options.root ?? "";
	return {
		name: "codeatlasdev-ui:service-worker",
		configResolved(config) {
			if (!root) root = config.root;
		},
		buildStart() {
			for (const file of SERVICE_WORKER_FILES) {
				const path = join(root, file);
				if (!existsSync(path)) continue;
				const source = readFileSync(path, "utf-8");
				if (/\bskipWaiting\s*\(/.test(source) && !source.includes("createAppServiceWorker"))
					console.warn(
						`\n[codeatlasdev/ui] ${file} calls skipWaiting() on its own.\n` +
							"  Every deploy then replaces the code of tabs that are already open.\n" +
							"  Use createAppServiceWorker from '@codeatlasdev/ui/offline/worker': it skips waiting on the\n" +
							"  first install only and waits for the page (UpdateNotice) on every update.\n"
					);
			}
		},
	};
}

// ── caErrorPlugin ─────────────────────────────────────────────────────────────

import { mkdirSync, writeFileSync } from "node:fs";

export interface CaErrorPluginOptions extends ErrorHtmlOptions {
	root?: string;
	/** @default 'src/routes' */
	routesDir?: string;
	/**
	 * Write default +error.svelte and src/error.html if absent.
	 * Files are NEVER overwritten. Default: false (warn only).
	 */
	scaffold?: boolean;
	/**
	 * Whether to also scaffold src/error.html. Only used when scaffold:true. The page takes its
	 * colors from `theme` (pass the same object as `caThemePlugin`) and its copy and `lang` from
	 * `locale`; the plugin warns when `locale` is not set, since the copy is then English.
	 * @default true
	 */
	scaffoldErrorHtml?: boolean;
}

/** Vite plugin: at build start, warns when `+error.svelte` (and `src/error.html`) are missing from the app; with `scaffold: true` it writes default ones once and never overwrites existing files. */
export function caErrorPlugin(options: CaErrorPluginOptions = {}): Plugin {
	const { routesDir = "src/routes", scaffold = false, scaffoldErrorHtml = true } = options;
	const html = { theme: options.theme, locale: options.locale };

	const templateDir = resolve(dirname(fileURLToPath(import.meta.url)), "kit/templates");

	let root = options.root ?? "";

	return {
		name: "codeatlasdev-ui:error-pages",

		configResolved(config) {
			if (!root) root = config.root;
		},

		buildStart() {
			checkOrScaffold(root, routesDir, templateDir, scaffold, scaffoldErrorHtml, html);
		},

		configureServer() {
			return () => {
				checkOrScaffold(root, routesDir, templateDir, scaffold, scaffoldErrorHtml, html);
			};
		},
	};
}

function checkOrScaffold(
	root: string,
	routesDir: string,
	templateDir: string,
	scaffold: boolean,
	scaffoldErrorHtml: boolean,
	html: ErrorHtmlOptions
): void {
	const errorPageDest = join(root, routesDir, "+error.svelte");
	const errorHtmlDest = join(root, "src", "error.html");

	if (!existsSync(errorPageDest)) {
		if (scaffold) {
			const src = join(templateDir, "+error.svelte");
			if (existsSync(src)) {
				ensureDir(dirname(errorPageDest));
				writeFileSync(errorPageDest, readFileSync(src, "utf-8"), "utf-8");
				console.info(
					`\n[codeatlasdev/ui] Scaffolded ${routesDir}/+error.svelte\n  Create your own to customise.\n`
				);
			}
		} else {
			console.warn(
				`\n[codeatlasdev/ui] No +error.svelte at ${routesDir}/\n` +
					`  Quick start:\n\n` +
					`    <script>\n` +
					`      import { ErrorPage } from '@codeatlasdev/ui';\n` +
					`      import { page } from '$app/state';\n` +
					`    </script>\n` +
					`    <ErrorPage status={page.status} message={page.error?.message} />\n\n` +
					`  Or: caErrorPlugin({ scaffold: true })\n`
			);
		}
	}

	if (scaffoldErrorHtml && scaffold && !existsSync(errorHtmlDest)) {
		ensureDir(dirname(errorHtmlDest));
		writeFileSync(errorHtmlDest, errorHtml(html), "utf-8");
		console.info(
			`\n[codeatlasdev/ui] Scaffolded src/error.html (lang="${html.locale ?? "en"}")\n  Edit freely — won't be overwritten.\n`
		);
		if (!html.locale)
			console.warn(
				'[codeatlasdev/ui] src/error.html copy is English. Pass `locale` (e.g. caErrorPlugin({ scaffold: true, locale: "pt-BR" })) or translate it by hand.\n'
			);
	}
}

function ensureDir(dir: string): void {
	if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
}
