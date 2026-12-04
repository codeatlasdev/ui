import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { type Browser, chromium } from "playwright";
import { createServer, type ViteDevServer } from "vite";

export const PKG = join(import.meta.dir, "..");
export const SRC = join(PKG, "src/lib");

const APP_HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />%sveltekit.head%</head><body><div>%sveltekit.body%</div></body></html>`;

/**
 * A throwaway SvelteKit app under `packages/ui/<prefix>*` served by Vite's dev server, with a Chromium to browse it.
 * `start` goes in `beforeAll`, `stop` in `afterAll` (safe after a partial start). `files` maps a path under the app
 * (`src/routes/+layout.svelte`) to its content; `viteConfig` is the body of `vite.config.js`.
 */
export function kitApp(prefix: string, name: string) {
	let root = "";
	let server: ViteDevServer | undefined;
	let browser: Browser | undefined;
	let url = "";
	return {
		get root() {
			return root;
		},
		get url() {
			return url;
		},
		get browser() {
			return browser as Browser;
		},
		async start({ viteConfig, files }: { viteConfig: string; files: Record<string, string> }) {
			root = mkdtempSync(join(PKG, prefix));
			const all = {
				"vite.config.js": viteConfig,
				"package.json": JSON.stringify({ name, type: "module" }),
				"src/app.html": APP_HTML,
				...files,
			};
			for (const [path, content] of Object.entries(all)) {
				mkdirSync(dirname(join(root, path)), { recursive: true });
				writeFileSync(join(root, path), content);
			}
			// Kit resolves its runtime files relative to the working directory.
			process.chdir(root);
			server = await createServer({
				root,
				logLevel: "silent",
				server: { port: 0, host: "127.0.0.1" },
			});
			await server.listen();
			const addr = server.httpServer?.address();
			url = `http://127.0.0.1:${typeof addr === "object" && addr ? addr.port : 0}`;
			browser = await chromium.launch();
		},
		async stop() {
			process.chdir(PKG);
			await browser?.close();
			await server?.close();
			if (root) rmSync(root, { recursive: true, force: true });
		},
	};
}
