import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";
import { type AeoOptions, aeoAssets, llmsFiles } from "../../seo/aeo.js";

const AEO_MODULE = "virtual:codeatlas-ui/aeo";

/**
 * Answer-engine discovery for an Astro site (`@codeatlasdev/ui/seo/aeo`):
 *
 * - `llms.txt` for the site and one per section (`llms.sections[].slug`), written to the build output
 *   and served in dev;
 * - a Markdown twin per page in `twins` (`/produtos` -> `/produtos.md`), written to the build output;
 * - `Accept: text/markdown` (and AI crawlers) get the twin where a server runs the middleware (SSR, dev);
 * - every HTML page that has a twin carries `<link rel="alternate" type="text/markdown">`, in the
 *   prerendered HTML too.
 *
 *   integrations: [svelte(), caUI(theme), caAeo({ llms, twins })]
 */
export function caAeo(options: AeoOptions = {}): AstroIntegration {
	// Fails the build on a bad slug before any page renders.
	if (options.llms) llmsFiles(options.llms);
	const assets = aeoAssets(options);
	return {
		name: "@codeatlasdev/ui:aeo",
		hooks: {
			"astro:config:setup": ({ addMiddleware, updateConfig }) => {
				updateConfig({
					vite: {
						plugins: [
							{
								name: "@codeatlasdev/ui:aeo",
								resolveId: (id) => (id === AEO_MODULE ? `\0${AEO_MODULE}` : null),
								load: (id) =>
									id === `\0${AEO_MODULE}`
										? `export const llms = ${JSON.stringify(options.llms)};\nexport const twins = ${JSON.stringify(options.twins ?? {})};`
										: null,
							},
						],
					},
				});
				addMiddleware({
					order: "pre",
					entrypoint: fileURLToPath(new URL("./aeo-middleware.js", import.meta.url)),
				});
			},
			"astro:server:setup": ({ server }) => {
				server.middlewares.use((req, res, next) => {
					const asset = assets[new URL(req.url ?? "/", "http://localhost").pathname];
					if (!asset) return next();
					res.setHeader("content-type", asset.type);
					res.end(asset.body);
				});
			},
			"astro:build:done": async ({ dir }) => {
				const root = fileURLToPath(dir);
				for (const [path, { body }] of Object.entries(assets)) {
					const file = join(root, path);
					await mkdir(dirname(file), { recursive: true });
					await writeFile(file, body);
				}
			},
		},
	};
}
