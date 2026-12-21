// The `doctor` checks of how the kit is wired into a Vite app: the theme plugin, the CSS import, the SvelteKit hook and the viewport meta.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Finding } from "./doctor.ts";
import { workspaceApps } from "./init-workspace.ts";
import { lineOf } from "./paths.ts";

function read(root: string, path: string): string | null {
	const file = join(root, path);
	return existsSync(file) ? readFileSync(file, "utf8") : null;
}

/** The wiring every Vite app needs (SvelteKit or plain): the theme plugin and the CSS import. */
export function wiringFindings(root: string, files: string[]): Finding[] {
	const out: Finding[] = [];
	const fix = "bunx @codeatlasdev/ui init --write";
	const vite = read(root, "vite.config.ts") ?? read(root, "vite.config.js");
	if (vite !== null && !vite.includes("caThemePlugin"))
		out.push({
			id: "wiring-vite",
			level: "error",
			message:
				"vite config does not register caThemePlugin (no anti-FOUC script, no ssr.noExternal)",
			fix,
			file: "vite.config.ts",
		});
	const hasCss = files.some(
		(f) =>
			/\.(svelte|ts|js|astro|css)$/.test(f) &&
			readFileSync(f, "utf8").includes("@codeatlasdev/ui/styles/")
	);
	if (!hasCss)
		out.push({
			id: "wiring-css",
			level: "error",
			message: "no file imports @codeatlasdev/ui/styles/global.css",
			fix: 'add import "@codeatlasdev/ui/styles/global.css" to the root layout (SvelteKit) or the entry (Vite)',
		});
	return out;
}

/** The SvelteKit server hook: the theme handle and the error sanitizer. */
export function hookFindings(root: string): Finding[] {
	const out: Finding[] = [];
	const fix = "bunx @codeatlasdev/ui init --write";
	const hooks = read(root, "src/hooks.server.ts") ?? read(root, "src/hooks.server.js");
	if (hooks !== null) {
		if (!hooks.includes("caThemeHandle"))
			out.push({
				id: "wiring-hook",
				level: "error",
				message: "hooks.server does not export handle with caThemeHandle",
				fix,
				file: "src/hooks.server.ts",
			});
		if (!/export const handleError/.test(hooks) && !hooks.includes("createErrorHandler"))
			out.push({
				id: "wiring-handle-error",
				level: "error",
				message:
					"hooks.server does not export handleError (server errors reach the client unsanitized)",
				fix,
				file: "src/hooks.server.ts",
			});
	}
	return out;
}

export function viewportFinding(root: string): Finding[] {
	const file = existsSync(join(root, "src/app.html")) ? "src/app.html" : "index.html";
	const html = read(root, file);
	if (html === null) return [];
	const m = html.match(/<meta[^>]*name=["']viewport["'][^>]*>/);
	if (!m || m.index === undefined || m[0].includes("viewport-fit=cover")) return [];
	return [
		{
			id: "viewport-fit",
			level: "warn",
			message:
				"the viewport meta has no viewport-fit=cover, so the --ca-safe-* tokens stay 0 (content sits under the notch)",
			fix: 'use content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content"',
			file,
			line: lineOf(html, m.index),
		},
	];
}

/** No app here: at a workspace root, the apps to run doctor in. */
export function noFrameworkFinding(root: string): Finding {
	return {
		id: "no-framework",
		level: "error",
		message:
			"not a SvelteKit, Astro or Vite + Svelte project (no @sveltejs/kit, astro, or svelte and vite dependency)",
		fix: `run doctor in ${workspaceApps(root)?.join(", ") || "the app directory"}`,
	};
}
