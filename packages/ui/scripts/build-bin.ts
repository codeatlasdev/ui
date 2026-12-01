// Bundles bin/*.ts into dist/bin/*.js. `svelte` (a peer) and `typescript` (present in every
// SvelteKit/Astro project; the codemod parses with it) stay external; the rest is inlined so
// `npx @codeatlasdev/ui init` / `ca-ui-mcp` need no extra installs. The optional peers of
// `codeatlas-ui brand` (resvg ships a native .node binary) are resolved from the user's project.

import { chmodSync } from "node:fs";
import { join } from "node:path";
import { build } from "esbuild";

const root = join(import.meta.dir, "..");
const entries = ["codeatlas-ui", "ca-ui-mcp"];

await build({
	entryPoints: entries.map((e) => join(root, "bin", `${e}.ts`)),
	outdir: join(root, "dist/bin"),
	bundle: true,
	platform: "node",
	format: "esm",
	// The static check imports the Svelte compiler (a peer): a chunk loaded on first use keeps `ca-ui-mcp` starting without it.
	splitting: true,
	target: "node22",
	external: ["svelte", "svelte/*", "typescript", "@resvg/resvg-js", "png-to-ico", "vite"],
	// Bundled CJS deps (typescript, zod internals) call require(); give them one in ESM output.
	banner: {
		js: 'import { createRequire as __cr } from "node:module"; const require = __cr(import.meta.url);',
	},
	logLevel: "warning",
});
for (const e of entries) chmodSync(join(root, "dist/bin", `${e}.js`), 0o755);
console.log(`bin: ${entries.join(", ")}`);
