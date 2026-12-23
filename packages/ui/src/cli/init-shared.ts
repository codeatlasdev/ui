// What every init target shares: the step shape, the theme file and the small source edits.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { withGuide } from "./agent-guide.ts";

export interface Pkg {
	dependencies?: Record<string, string>;
	devDependencies?: Record<string, string>;
}

/** One file the setup wants: created when absent, otherwise patched (diff only unless `--write`). */
export interface Step {
	path: string;
	/** Content for a file that does not exist yet. */
	create?: string;
	/** Rewrites an existing file. Returns the same text when nothing needs to change, `null` when it cannot patch safely. */
	patch?: (current: string) => string | null;
	/** Shown when `patch` returns `null`. */
	manual?: string;
	/** The step is intentionally skipped: why. Nothing is created or patched. */
	note?: string;
	/** Printed with the closing notes when this run creates or patches the file (so a re-run stays quiet). */
	changeNote?: string;
}

export const THEME_BODY = `/**
 * One theme for the whole app. Pass it to caThemeHandle / caThemePlugin (SvelteKit)
 * or caUI (Astro) so the first paint already has the right preset and scheme.
 * Add a brand color with \`presets: [{ id: "brand", color: "#2563eb" }]\` and
 * \`defaultPreset: "brand"\`.
 *
 * Keep this a plain object and import only from \`@codeatlasdev/ui/vite\` (or \`/astro\`): vite.config
 * loads it in Node, where the package root (which imports .svelte files) cannot be evaluated. That
 * entry also exports \`designStyle("swiss", { ... })\` (or another id) for a design recipe.
 */
export const theme: ThemeOptions = {
	defaultPreset: "amber",
	defaultScheme: "system",
	look: "calm",
	// A new app has no padding of its own: a page with no PageShell gets the gutter.
	components: { page: { gutter: true } },
};
`;
export const THEME_TS = `import type { ThemeOptions } from "@codeatlasdev/ui/vite";\n\n${THEME_BODY}`;
export const ASTRO_THEME_TS = `import type { ThemeOptions } from "@codeatlasdev/ui/astro";\n\n${THEME_BODY}`;

export const VIEWPORT =
	"width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content";

export function readDeps(root: string): Record<string, string> | null {
	const pkgPath = join(root, "package.json");
	if (!existsSync(pkgPath)) return null;
	const pkg: Pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
	return { ...pkg.dependencies, ...pkg.devDependencies };
}

/** Insert `line` after the last top-level import (or at the top when there is none). */
export function addImport(src: string, line: string): string {
	if (src.includes(line)) return src;
	const imports = [...src.matchAll(/^import[^;]*?;[ \t]*$/gm)];
	const last = imports.at(-1);
	if (!last) return `${line}\n${src}`;
	const at = (last.index ?? 0) + last[0].length;
	return `${src.slice(0, at)}\n${line}${src.slice(at)}`;
}

/**
 * Module specifier of a `theme` the app already imports in one of `files` (the config or hook that
 * hands it to the theme plugin/handle), or `null`. The app then keeps its theme elsewhere (a shared
 * workspace package, say): init must not create a second, disagreeing one, and wires the files it
 * does touch to this one. An import of `own` (the file init writes: `src/lib/theme.ts`, reached
 * relatively, through `#lib` or through `$lib`) is init's own work from an earlier run, not the app's.
 */
export function existingThemeSpec(root: string, files: string[], own: string): string | null {
	for (const file of files) {
		const abs = join(root, file);
		if (!existsSync(abs)) continue;
		const m = readFileSync(abs, "utf8").match(
			/import\s*\{[^}]*\btheme\b[^}]*\}\s*from\s*["']([^"']+)["']/
		);
		if (!m) continue;
		const target = /^[#$]lib\//.test(m[1])
			? join(root, "src/lib", m[1].slice(5))
			: m[1].startsWith(".")
				? join(dirname(abs), m[1])
				: null;
		if (target?.replace(/\.ts$/, "") === join(root, own).replace(/\.ts$/, "")) continue;
		return m[1];
	}
	return null;
}

/** The step that would create the app's theme file, or the explanation that init keeps the app's own. */
export function themeStep(path: string, create: string, existing: string | null): Step {
	return existing
		? {
				path,
				note: `the app already imports its theme from "${existing}"; init keeps that existing theme.`,
			}
		: { path, create };
}

/**
 * AGENTS.md for the app's own agents: the consumer guide between markers. A file without the markers
 * gets the block appended; one with them has only that block replaced, so the app's own rules stay.
 */
export function agentsStep(): Step {
	return { path: "AGENTS.md", create: withGuide(null), patch: withGuide };
}
/** The viewport meta of an HTML shell set to `VIEWPORT`; `null` when the page has none to rewrite. */
export function viewportPatch(src: string): string | null {
	if (src.includes("viewport-fit=cover")) return src;
	const m = src.match(/<meta\s+name="viewport"\s+content="[^"]*"\s*\/?>/);
	if (!m) return null;
	return src.replace(m[0], `<meta name="viewport" content="${VIEWPORT}" />`);
}
