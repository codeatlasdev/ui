/**
 * Preload of the DOM test layer (`bun run test:dom`, #1354): a real Svelte client build of the component under a
 * happy-dom window, for what needs no browser (props, state, roles, names, keyboard, forms, axe without contrast).
 * Layout, top layer, popover, `:focus-visible`, computed styles and contrast stay in browser mode (AGENTS.md).
 *
 * Needs `bun test --conditions browser`: without it Svelte loads its server build (`lifecycle_function_unavailable`).
 * Three things, nothing else:
 *  1. the Svelte loader: `.svelte` with `css: "injected"` (no virtual CSS modules) and `.svelte.[jt]s` through `compileModule`;
 *  2. the happy-dom window (`GlobalRegistrator`), unregistered after the last test (a registered window keeps the process open);
 *  3. `Element.prototype.animate(...).finished` gets an empty `.catch`: cancelling an outro on unmount rejects it (happy-dom#2412).
 */
import { afterAll, afterEach, expect } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { plugin } from "bun";
import { compile, compileModule } from "svelte/compiler";

const ts = new Bun.Transpiler({ loader: "ts" });
plugin({
	name: "svelte-dom-layer",
	setup(build) {
		build.onLoad({ filter: /\.svelte$/ }, async ({ path }) => {
			const { js } = compile(await Bun.file(path).text(), {
				filename: path,
				generate: "client",
				css: "injected",
				dev: true,
			});
			return { contents: js.code, loader: "js" };
		});
		build.onLoad({ filter: /\.svelte\.[jt]s$/ }, async ({ path }) => {
			const source = await Bun.file(path).text();
			const { js } = compileModule(path.endsWith(".ts") ? ts.transformSync(source) : source, {
				filename: path,
				generate: "client",
				dev: true,
			});
			return { contents: js.code, loader: "js" };
		});
	},
});

GlobalRegistrator.register({ url: "http://localhost/", width: 1280, height: 720 });

const animate = Element.prototype.animate;
Element.prototype.animate = function (...args: Parameters<typeof animate>) {
	const animation = animate.apply(this, args);
	animation.finished.catch(() => {});
	return animation;
};

// Like the browser layer, a test starts from an empty page; a test that sets a theme or a token on <html> undoes it itself.
afterEach(() => {
	document.body.replaceChildren();
	expect.hasAssertions();
});

afterAll(() => GlobalRegistrator.unregister());
