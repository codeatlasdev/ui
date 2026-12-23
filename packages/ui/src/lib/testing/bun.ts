/// <reference types="bun" />
// The `bun test` preload for Svelte components: `preload = ["@codeatlasdev/ui/testing/bun"]` in bunfig.toml.
// A happy-dom window (optional peer `@happy-dom/global-registrator`), a loader that compiles `.svelte` and
// `.svelte.[jt]s` for the client, and `cleanup()` after each test.

import { afterEach } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { plugin } from "bun";
import { compile, compileModule } from "svelte/compiler";

// Bun's own are what production runs; happy-dom's Node-based copies break real servers. Only the DOM is faked.
const NATIVE = [
	"AbortController",
	"AbortSignal",
	"Blob",
	"BroadcastChannel",
	"File",
	"FormData",
	"Headers",
	"Request",
	"Response",
	"TextDecoder",
	"TextEncoder",
	"URL",
	"URLSearchParams",
	"WebSocket",
	"fetch",
	"queueMicrotask",
	"setInterval",
	"setTimeout",
	"clearInterval",
	"clearTimeout",
	"structuredClone",
] as const;

const native = NATIVE.map(
	(name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const
);
GlobalRegistrator.register({ url: "http://localhost:3000/" });
const DomFormData = globalThis.FormData;
for (const [name, descriptor] of native)
	if (descriptor) Object.defineProperty(globalThis, name, descriptor);

// Bun's `FormData` sends, happy-dom's reads a form: `new FormData(form)` is Bun's with the entries happy-dom found.
globalThis.FormData = new Proxy(globalThis.FormData, {
	construct(target, [form, submitter]: ConstructorParameters<typeof FormData>, self) {
		const data: FormData = Reflect.construct(target, [], self);
		if (form)
			for (const [name, value] of new DomFormData(form, submitter))
				data.append(
					name,
					typeof value === "string" || value instanceof File
						? value
						: new File([], (value as File).name)
				);
		return data;
	},
});

// No dead-code elimination: it drops `void x;`, which a rune module uses to subscribe to `$state`.
const ts = new Bun.Transpiler({ loader: "ts", deadCodeElimination: false });

plugin({
	name: "codeatlas-ui-svelte",
	setup(build) {
		// `bun test` has no "browser" condition, so `svelte` resolves to its server build, where `mount` throws.
		build.onLoad({ filter: /[\\/]svelte[\\/]src[\\/](?:[\w-]+[\\/])?index-server\.js$/ }, () => ({
			contents: 'export * from "./index-client.js";',
			loader: "js",
		}));
		build.onLoad(
			{ filter: /[\\/]svelte[\\/]src[\\/]internal[\\/]server[\\/]init-operations\.js$/ },
			() => ({ contents: 'import "../init-operations.js";', loader: "js" })
		);
		build.onLoad({ filter: /\.svelte$/ }, async ({ path }) => {
			const { js } = compile(await Bun.file(path).text(), {
				filename: path,
				generate: "client",
				css: "injected",
			});
			return { contents: js.code, loader: "js" };
		});
		build.onLoad({ filter: /\.svelte\.[jt]s$/ }, async ({ path }) => {
			const source = await Bun.file(path).text();
			const code = path.endsWith(".ts") ? ts.transformSync(source) : source;
			const { js } = compileModule(code, { filename: path, generate: "client" });
			return { contents: js.code, loader: "js" };
		});
	},
});

// After the window exists: `svelte` reads `document` when it loads.
const { cleanup } = await import("./render.js");
afterEach(cleanup);
