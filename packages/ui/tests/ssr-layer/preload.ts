/**
 * Preload of the server-render layer (`bun run --cwd packages/ui test:ssr`, #1920): components rendered through
 * `svelte/server`, to prove nothing leaks between requests and the server HTML holds what hydration expects. It is
 * the DOM layer's loader with `generate: "server"`, and no window: `document` stays undefined, as on a server.
 */
import { afterEach, expect } from "bun:test";
import { plugin } from "bun";
import { compile, compileModule } from "svelte/compiler";

const ts = new Bun.Transpiler({ loader: "ts" });
plugin({
	name: "svelte-ssr-layer",
	setup(build) {
		build.onLoad({ filter: /\.svelte$/ }, async ({ path }) => {
			const { js } = compile(await Bun.file(path).text(), {
				filename: path,
				generate: "server",
				dev: true,
			});
			return { contents: js.code, loader: "js" };
		});
		build.onLoad({ filter: /\.svelte\.[jt]s$/ }, async ({ path }) => {
			const source = await Bun.file(path).text();
			const { js } = compileModule(path.endsWith(".ts") ? ts.transformSync(source) : source, {
				filename: path,
				generate: "server",
				dev: true,
			});
			return { contents: js.code, loader: "js" };
		});
	},
});

afterEach(() => {
	expect.hasAssertions();
});
