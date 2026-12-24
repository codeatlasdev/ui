// Vite plugin: Astro writes into a page the styles of every module the page can `import()`. The gallery can mount any
// demo, so each of its 511 pages carried the styles of all of them (about 300 kB of head). The loaders therefore live in
// a build entry of their own, reached by URL: no page owns it, and Vite loads a demo's styles together with the demo.
import { fileURLToPath } from "node:url";
import type { ViteUserConfig } from "astro";

type Plugin = Extract<NonNullable<ViteUserConfig["plugins"]>[number], { name: string }>;

const ID = "virtual:ca-stage-demos";
const REGISTRY = fileURLToPath(
	new URL("../src/components/gallery/demo-registry.ts", import.meta.url)
);

/** The plugin, and the `assetsInlineLimit` answer for the sheets the demos need as files. */
export function stageDemos(): { plugin: Plugin; keepsFile: (file: string) => boolean } {
	const sheets = new Set<string>();
	let build = false;
	let ref = "";
	return {
		keepsFile: (file) => sheets.has(file),
		plugin: {
			name: "ca-stage-demos",
			configResolved(config) {
				build = config.command === "build";
			},
			resolveId: (id) => (id === ID ? `\0${ID}` : undefined),
			load(id) {
				if (id !== `\0${ID}`) return;
				if (!build) return `export const registry = () => import(${JSON.stringify(REGISTRY)});`;
				// The server never mounts a demo.
				if (this.environment.name !== "client")
					return "export const registry = () => new Promise(() => {});";
				ref = this.emitFile({ type: "chunk", id: REGISTRY, preserveSignature: "strict" });
				return `export const registry = () => import(/* @vite-ignore */ import.meta.ROLLUP_FILE_URL_${ref});`;
			},
			// Before Astro decides what to inline: a sheet it writes into some other page is deleted as a file, and the
			// demo that needs it here would mount unstyled.
			generateBundle: {
				order: "pre",
				handler(_options, bundle) {
					if (!ref || this.environment.name !== "client") return;
					const seen = new Set([this.getFileName(ref)]);
					for (const name of seen) {
						const chunk = bundle[name];
						if (chunk?.type !== "chunk") continue;
						for (const css of chunk.viteMetadata?.importedCss ?? []) sheets.add(css);
						for (const next of [...chunk.imports, ...chunk.dynamicImports]) seen.add(next);
					}
				},
			},
		},
	};
}
