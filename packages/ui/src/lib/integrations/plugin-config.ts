// The `config` and `configResolved` parts of `caThemePlugin`. @tanstack/svelte-table ships .svelte imports without extensions and shiki is
// ESM-only: both are bundled by Vite instead of Node's SSR resolver. In dev, the app's font packages are served
// (#1886): Bun's isolated installs and pnpm's store link `node_modules/@fontsource/*` to a directory outside the
// project, and Vite answers 403 for a file outside `server.fs.allow`, so the theme's fonts silently fell back.
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { isAbsolute, join, relative } from "node:path";
import type { ResolvedConfig, UserConfig } from "vite";
import { SSR_NO_EXTERNAL } from "../theme/define.js";

export const themePluginConfig = (): UserConfig => ({ ssr: { noExternal: SSR_NO_EXTERNAL } });

const FONT_PACKAGE = /^@fontsource(?:-variable)?\//;

/** The real directories of the app's `@fontsource*` dependencies that live outside `root`. */
export function fontPackageDirs(root: string): string[] {
	const file = join(root, "package.json");
	if (!existsSync(file)) return [];
	const pkg = JSON.parse(readFileSync(file, "utf8"));
	const names = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }).filter((n) =>
		FONT_PACKAGE.test(n)
	);
	const base = realpathSync(root);
	const out: string[] = [];
	for (const name of names) {
		const link = join(root, "node_modules", name);
		if (!existsSync(link)) continue;
		const real = realpathSync(link);
		const rel = relative(base, real);
		if (rel.startsWith("..") || isAbsolute(rel)) out.push(real);
	}
	return out;
}

/**
 * Lets the dev server serve each font package outside the project. It adds to the list Vite already resolved
 * (`configResolved`): setting the option in `config` turns Vite's own default off, and rebuilding that default took
 * an `import("vite")`, which an isolated install cannot resolve from this package (#2210).
 */
export function allowFontPackages(
	config: Pick<ResolvedConfig, "command" | "root" | "server">
): void {
	if (config.command !== "serve") return;
	for (const dir of fontPackageDirs(config.root))
		config.server.fs.allow.push(dir.replaceAll("\\", "/"));
}
