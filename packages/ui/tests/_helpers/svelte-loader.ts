import { plugin } from "bun";
import { compile, compileModule } from "svelte/compiler";

/** Set on `globalThis` once this loader is in place, for the unit preload that runs beside it (#2156). */
export const SVELTE_LOADER = "__caSvelteLoader";

/**
 * Teaches `bun test` to import `.svelte` components and `.svelte.[jt]s` rune modules: the one loader of the DOM layer
 * (`generate: "client"`, CSS injected, no virtual CSS modules) and of the SSR layer (`generate: "server"`).
 *
 * It is the only loader of its run: from the repository root `bun test` also loads bunfig.toml's unit preload,
 * whose server-side rune compiler, registered first, would otherwise win over the DOM layer's client one (#2057).
 */
export function registerSvelteLoader(generate: "client" | "server"): void {
	plugin.clearAll();
	Object.defineProperty(globalThis, SVELTE_LOADER, { value: generate, configurable: true });
	// No dead-code elimination: it drops `void version;`, the statement a rune module reads `$state` with to
	// subscribe, and the module stops reacting under test while the published build keeps it (#1822).
	const ts = new Bun.Transpiler({ loader: "ts", deadCodeElimination: false });
	plugin({
		name: `svelte-${generate}-layer`,
		setup(build) {
			build.onLoad({ filter: /\.svelte$/ }, async ({ path }) => {
				const source = await Bun.file(path).text();
				const css = generate === "client" ? "injected" : undefined;
				// The site compiles its examples with `await` in markup (site/svelte.config.js); the package does not use it.
				const experimental = { async: /[\\/]site[\\/]src[\\/]demos[\\/]/.test(path) };
				const { js } = compile(source, { filename: path, generate, css, dev: true, experimental });
				return { contents: js.code, loader: "js" };
			});
			build.onLoad({ filter: /\.svelte\.[jt]s$/ }, async ({ path }) => {
				const source = await Bun.file(path).text();
				const code = path.endsWith(".ts") ? ts.transformSync(source) : source;
				const { js } = compileModule(code, { filename: path, generate, dev: true });
				return { contents: js.code, loader: "js" };
			});
		},
	});
}
