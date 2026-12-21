// The `doctor` checks of a plain Vite + Svelte app (#1886): what `init` writes for it, and the Kit-only plugin it must not have.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Finding } from "./doctor.ts";

const CODE = /\.(svelte|ts|js)$/;
const FIX = "bunx @codeatlasdev/ui init --write";

export function spaFindings(root: string, files: string[]): Finding[] {
	const sources = files.filter((f) => CODE.test(f)).map((f) => readFileSync(f, "utf8"));
	const some = (re: RegExp) => sources.some((s) => re.test(s));
	const out: Finding[] = [];
	if (!some(/\bcolorScheme\.init\(/))
		out.push({
			id: "spa-color-scheme",
			level: "warn",
			message:
				"colorScheme.init() is never called: the scheme a user picks is not kept, and `system` does not follow the OS after load",
			fix: `call colorScheme.init() in the entry before mount() (${FIX})`,
		});
	// A client router (a module named like one, or `pushState`) that the kit's links do not know (#1885).
	if (some(/\bpushState\(|from\s*["'][^"']*router[^"']*["']/) && !some(/\bsetRouter\(/))
		out.push({
			id: "spa-router",
			level: "warn",
			message:
				"the app routes on the client but never calls setRouter: every internal link the kit draws reloads the document",
			fix: 'call setRouter({ navigate: (href) => go(href) }) from "@codeatlasdev/ui" once in the entry',
		});
	if (
		some(/import\s*\{[^}]*\btoast\b[^}]*\}\s*from\s*["']@codeatlasdev\/ui["']/) &&
		!some(/<Toaster\b/)
	)
		out.push({
			id: "spa-toaster",
			level: "warn",
			message: "toast is called but no <Toaster /> is rendered: the messages never show",
			fix: `render <Toaster /> once in the component you mount (${FIX})`,
		});
	const config = ["vite.config.ts", "vite.config.js", "vite.config.mts", "vite.config.mjs"]
		.map((f) => join(root, f))
		.find(existsSync);
	if (config && /caErrorPlugin\(\s*\{[^}]*\bscaffold\s*:\s*true/.test(readFileSync(config, "utf8")))
		out.push({
			id: "spa-error-scaffold",
			level: "error",
			message:
				"caErrorPlugin({ scaffold: true }) writes SvelteKit routes (src/routes/+error.svelte) into an app without SvelteKit",
			fix: "remove caErrorPlugin from the vite config",
			file: config.slice(root.length + 1),
		});
	return out;
}
