import { existsSync, readFileSync, realpathSync } from "node:fs";
import { join, relative, resolve } from "node:path";

/**
 * Directories the Vite dev server may serve files from (`server.fs.allow`): the repo, plus the real location of every
 * dependency of the site that lives outside it. With bun's global store (`globalStore = true` in a user's
 * `~/.bunfig.toml`, or a package store a dev tool points `BUN_INSTALL_CACHE_DIR` at), `node_modules/<name>` is a
 * symlink into `~/.bun/install/cache/links/...`; Vite resolves it to that path and refuses it ("outside of Vite
 * serving allow list"), so the self-hosted fonts imported by the layout never loaded in dev.
 */
export function fsAllow(siteDir: string): string[] {
	// Real path: on macOS a temp or symlinked checkout (/var -> /private/var) would read as outside itself.
	const root = realpathSync(resolve(siteDir, ".."));
	const pkg = JSON.parse(readFileSync(join(siteDir, "package.json"), "utf8")) as {
		dependencies?: Record<string, string>;
		devDependencies?: Record<string, string>;
	};
	const names = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
	const outside = new Set<string>();
	for (const name of names) {
		const link = join(siteDir, "node_modules", name);
		if (!existsSync(link)) continue;
		const real = realpathSync(link);
		if (relative(root, real).startsWith("..")) outside.add(real);
	}
	return [root, ...[...outside].sort()];
}
