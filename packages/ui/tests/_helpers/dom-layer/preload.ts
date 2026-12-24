/**
 * Preload of the DOM test layer (`bun run test:dom`, #1354): a real Svelte client build of the component under a
 * happy-dom window, for what needs no browser (props, state, roles, names, keyboard, forms, axe without contrast).
 * Layout, top layer, popover, `:focus-visible`, computed styles and contrast stay in browser mode (AGENTS.md).
 *
 * Needs `bun test --conditions browser`: without it Svelte loads its server build (`lifecycle_function_unavailable`).
 * Five things, nothing else:
 *  1. the Svelte loader: `.svelte` with `css: "injected"` (no virtual CSS modules) and `.svelte.[jt]s` through `compileModule`;
 *  2. the happy-dom window (`GlobalRegistrator`), unregistered after the last test (a registered window keeps the process open);
 *  3. `Element.prototype.animate(...).finished` gets an empty `.catch`: cancelling an outro on unmount rejects it (happy-dom#2412);
 *  4. the window is not an iPhone: `CSS.supports` says no to `-webkit-touch-callout`;
 *  5. after each test, every component `render` mounted is unmounted (`mounted.ts`), `<body>` is emptied the
 *     locale goes back to none chosen and the page is at its top.
 */
import { afterAll, afterEach, expect } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { registerSvelteLoader } from "../svelte-loader.ts";
import { unmountAll } from "./mounted.ts";

registerSvelteLoader("client");

GlobalRegistrator.register({ url: "http://localhost/", width: 1280, height: 720 });

const { openLayers } = await import("../../../src/lib/primitives/layer.ts");
const { setLocale } = await import("../../../src/lib/i18n/state.svelte.ts");

// happy-dom says yes to every property: no test runs on an iPhone unless it says so (`actions/hold-field.ts`).
const supports = CSS.supports;
Object.getPrototypeOf(CSS).supports = function (...args: Parameters<typeof supports>) {
	return !args[0].includes("touch-callout") && supports.apply(this, args);
};

const scrollY = Object.getOwnPropertyDescriptor(window, "scrollY");

const animate = Element.prototype.animate;
Element.prototype.animate = function (...args: Parameters<typeof animate>) {
	const animation = animate.apply(this, args);
	animation.finished.catch(() => {});
	return animation;
};

// Like the browser layer, a test starts from an empty page; a test that sets a theme or a token on <html> undoes it itself.
// Unmount first: emptying <body> alone leaves the components' effects, listeners and open layers running.
afterEach(() => {
	unmountAll();
	document.body.replaceChildren();
	// No language chosen, as in a new app: a file that left one behind decided what the next file read.
	setLocale("");
	// A test that says where the page is replaces it: left behind, every later file read that number.
	Reflect.deleteProperty(window, "scrollY");
	if (scrollY) Object.defineProperty(window, "scrollY", scrollY);
	if (window.scrollY) window.scrollTo(0, 0);
	// A layer left open counts in every later file, and the order of the files is not the same on every machine.
	if (openLayers().count)
		throw new Error("this test left a layer open: mount through `render`, or `track` the unmount");
	expect.hasAssertions();
});

afterAll(() => GlobalRegistrator.unregister());
