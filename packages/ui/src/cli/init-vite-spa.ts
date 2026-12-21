// init on a plain Vite + Svelte app (#1886): no Kit, no Astro. `caThemePlugin` injects the theme script into
// index.html; the entry imports the CSS and starts `colorScheme`; the root component renders the `Toaster` once.
// `caErrorPlugin({ scaffold })` is never added: it writes SvelteKit routes.
import { existsSync, readFileSync } from "node:fs";
import { join, posix } from "node:path";
import {
	addImport,
	agentsStep,
	existingThemeSpec,
	type Step,
	THEME_TS,
	themeStep,
	viewportPatch,
} from "./init-shared.ts";
import { viteConfigPatch } from "./init-vite-config.ts";

/** A plain Vite + Svelte app: `svelte` and `vite`, checked after Kit and Astro. */
export const isViteSpa = (deps: Record<string, string> | null) => !!deps?.svelte && !!deps?.vite;

const CONFIGS = ["vite.config.ts", "vite.config.js", "vite.config.mts", "vite.config.mjs"];
const THEME = "src/lib/theme.ts";
const CSS = 'import "@codeatlasdev/ui/styles/global.css";';
const MOUNT = /^.*\b(?:mount|hydrate)\(/m;

/** The module `index.html` loads (`<script type="module" src="/src/main.ts">`), relative to the root. */
function entryOf(root: string): string | null {
	const html = join(root, "index.html");
	if (!existsSync(html)) return null;
	const tag = readFileSync(html, "utf8").match(/<script\b[^>]*\btype="module"[^>]*>/)?.[0];
	return tag?.match(/\bsrc="\/?([^"]+)"/)?.[1] ?? null;
}

/** The `.svelte` file the entry mounts: `import App from "./App.svelte"` used in `mount(App, …)`. */
function rootComponentOf(root: string, entry: string): string | null {
	const src = readFileSync(join(root, entry), "utf8");
	const name = src.match(/\b(?:mount|hydrate)\(\s*(\w+)/)?.[1];
	const spec = name
		? src.match(new RegExp(`import\\s+${name}\\s+from\\s+["'](\\.[^"']+\\.svelte)["']`))?.[1]
		: undefined;
	return spec ? posix.join(posix.dirname(entry), spec) : null;
}

/** The CSS import, and `colorScheme.init()` before the app mounts (the store must read `<html>` first). */
function entryPatch(src: string): string | null {
	let out = src.includes("@codeatlasdev/ui/styles/global.css") ? src : addImport(src, CSS);
	if (/\bcolorScheme\.init\(/.test(out)) return out;
	if (!MOUNT.test(out)) return null;
	out = addImport(out, 'import { colorScheme } from "@codeatlasdev/ui";');
	const at = out.search(MOUNT);
	return `${out.slice(0, at)}colorScheme.init();\n\n${out.slice(at)}`;
}

/** `<Toaster />` once, at the end of the root component, with its import in the instance script. */
function toasterPatch(src: string): string {
	if (/<Toaster\b/.test(src)) return src;
	const line = 'import { Toaster } from "@codeatlasdev/ui";';
	const script = src.match(/<script\b(?![^>]*\bmodule\b)[^>]*>/)?.[0];
	const imported = script
		? src.replace(script, `${script}\n\t${line}`)
		: `<script lang="ts">\n\t${line}\n</script>\n\n${src}`;
	return `${imported.replace(/\s*$/, "")}\n\n<Toaster />\n`;
}

export function viteSpaSteps(root: string): Step[] {
	const config = CONFIGS.find((f) => existsSync(join(root, f))) ?? "vite.config.ts";
	const existing = existingThemeSpec(root, [config], THEME);
	const entry = entryOf(root);
	const app = entry && existsSync(join(root, entry)) ? rootComponentOf(root, entry) : null;
	const plugin = { name: "caThemePlugin", call: "caThemePlugin(theme)" };
	return [
		themeStep(THEME, THEME_TS, existing),
		{
			path: config,
			patch: (src) => viteConfigPatch(src, existing ?? `./${THEME}`, [plugin]),
			manual: 'Add caThemePlugin(theme) from "@codeatlasdev/ui/vite" to `plugins`.',
		},
		{
			path: "index.html",
			patch: viewportPatch,
			manual: 'Add <meta name="viewport" content="…, viewport-fit=cover, …"> to the head.',
		},
		entry
			? {
					path: entry,
					patch: entryPatch,
					manual: `${CSS} and call colorScheme.init() before mount().`,
				}
			: { path: "src/main.ts", note: "index.html loads no module script to patch." },
		app
			? { path: app, patch: toasterPatch }
			: { path: "src/App.svelte", note: "render <Toaster /> once in the component you mount." },
		agentsStep(),
	];
}

/** What init cannot see from one entry. */
export const VITE_SPA_NOTES = [
	"Another HTML entry (a second page of the build) needs the same two lines in its own module: the global.css import and colorScheme.init() before mount().",
];
