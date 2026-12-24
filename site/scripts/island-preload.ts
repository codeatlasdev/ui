// Astro integration: names in the head of each page the scripts of the islands that start with it. An island's file
// imports others, those import more, and a phone finds out one trip at a time: seven trips before the menu answers.
// Measured over HTTP/2 at 300 ms and 100 kB/s: the header of the home answers in 3.7 s, not 6; a docs page in 3.5, not 4.6.
import { globSync, readFileSync, writeFileSync } from "node:fs";
import { join, posix } from "node:path";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";

/**
 * One import at the start of a built file, after a comment or the list Vite writes for the parts loaded on demand. The
 * bundler puts them all there; further down, an import is the text of a demo.
 */
const LEADING =
	/(?:\s|\/\*[\s\S]*?\*\/|const __vite__mapDeps=[^\n]*?=>i\.map\(i=>d\[i\]\);)*(?:import|export)\s*(?:[^"'()]*?\bfrom\s*)?["']([^"']+)["']\s*;?/y;

/** The files a built script imports before it runs. `import()` is not one: that part loads when it is asked for. */
export function importsOf(path: string, source: string): string[] {
	const out: string[] = [];
	LEADING.lastIndex = 0;
	for (let m = LEADING.exec(source); m; m = LEADING.exec(source))
		out.push(posix.resolve(posix.dirname(path), m[1]));
	return out;
}

/** `html` with a `modulepreload` for every script its `client:load` islands need. `read` gives a built file. */
export function preloaded(html: string, read: (path: string) => string | undefined): string {
	const found = new Set<string>();
	const queue = [...html.matchAll(/<astro-island\b[^>]*>/g)]
		.filter(([tag]) => tag.includes('client="load"'))
		.flatMap(([tag]) =>
			[...tag.matchAll(/(?:component|renderer)-url="([^"]+)"/g)].map((m) => m[1])
		);
	for (let path = queue.shift(); path; path = queue.shift()) {
		if (found.has(path)) continue;
		found.add(path);
		queue.push(...importsOf(path, read(path) ?? ""));
	}
	if (!found.size) return html;
	const links = [...found].map((path) => `<link rel="modulepreload" href="${path}">`).join("");
	return html.replace("</head>", () => `${links}</head>`);
}

export function islandPreload(): AstroIntegration {
	return {
		name: "codeatlas-island-preload",
		hooks: {
			"astro:build:done": ({ dir }) => {
				const dist = fileURLToPath(dir);
				const scripts = new Map<string, string | undefined>();
				const read = (path: string) => {
					if (!scripts.has(path)) scripts.set(path, readFileSync(join(dist, path), "utf8"));
					return scripts.get(path);
				};
				for (const file of globSync("**/*.html", { cwd: dist })) {
					const path = join(dist, file);
					const html = readFileSync(path, "utf8");
					const out = preloaded(html, read);
					if (out !== html) writeFileSync(path, out);
				}
			},
		},
	};
}
