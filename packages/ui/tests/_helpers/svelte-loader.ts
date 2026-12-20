import { plugin } from "bun";
import { compile, compileModule } from "svelte/compiler";

/**
 * Teaches `bun test` to import `.svelte` components and `.svelte.[jt]s` rune modules: the one loader of the DOM layer
 * (`generate: "client"`, CSS injected, no virtual CSS modules) and of the SSR layer (`generate: "server"`).
 */
export function registerSvelteLoader(generate: "client" | "server"): void {
	// No dead-code elimination: it drops `void version;`, the statement a rune module reads `$state` with to
	// subscribe, and the module stops reacting under test while the published build keeps it (#1822).
	const ts = new Bun.Transpiler({ loader: "ts", deadCodeElimination: false });
	plugin({
		name: `svelte-${generate}-layer`,
		setup(build) {
			build.onLoad({ filter: /\.svelte$/ }, async ({ path }) => {
				const source = await Bun.file(path).text();
				const css = generate === "client" ? "injected" : undefined;
				const { js } = compile(source, { filename: path, generate, css, dev: true });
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
