// The `config` hook of `caThemePlugin`. @tanstack/svelte-table ships .svelte imports without extensions and shiki is
// ESM-only: both are bundled by Vite instead of Node's SSR resolver. In dev, the app's font packages are served
// (#1886): Bun's isolated installs and pnpm's store link `node_modules/@fontsource/*` to a directory outside the
// project, and Vite answers 403 for a file outside `server.fs.allow`, so the theme's fonts silently fell back.
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { isAbsolute, join, relative } from "node:path";
import type { ConfigEnv, UserConfig } from "vite";
import { SSR_NO_EXTERNAL } from "../theme/define.js";

export async function themePluginConfig(user: UserConfig, env: ConfigEnv): Promise<UserConfig> {
	const allow = env.command === "serve" ? await fontFsAllow(user.root ?? process.cwd()) : [];
	return {
		ssr: { noExternal: SSR_NO_EXTERNAL },
		...(allow.length ? { server: { fs: { allow } } } : {}),
	};
}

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
 * `server.fs.allow` for the dev server: the workspace root Vite would allow on its own (setting the option turns
 * that default off) plus each font package outside it. Empty when every font package is inside the project.
 */
export async function fontFsAllow(root: string): Promise<string[]> {
	const dirs = fontPackageDirs(root);
	if (!dirs.length) return [];
	// Loaded here, not at the top: this module is the app's Vite config, where `vite` is always installed.
	const { searchForWorkspaceRoot } = await import("vite");
	return [searchForWorkspaceRoot(root), ...dirs];
}
