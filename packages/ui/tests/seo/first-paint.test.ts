import { afterAll, beforeEach, describe, expect, it } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import {
	firstPaintGuardHead,
	scrollRestoreHead,
} from "../../src/lib/integrations/head/first-paint.js";

// DOM only for this file; `afterAll` removes it so other unit files keep seeing a bare Bun global.
GlobalRegistrator.register({ url: "http://localhost/" });
afterAll(() => GlobalRegistrator.unregister());

const html = document.documentElement;
const g = globalThis as unknown as Record<string, unknown>;
const KEY = "ca-scroll:/docs?tab=a";

/** Runs every inline `<script>` of a head string, like the browser would. */
function run(head: string) {
	for (const m of head.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)) new Function(m[1] ?? "")();
}

let navType: string | undefined;
let scrollY = 0;
let scrollHeight = 5000;
let scrolled: number[] = [];
let rafs: Array<() => void> = [];
let expectSupported = false;

function define(target: object, prop: string, value: unknown) {
	Object.defineProperty(target, prop, { value, configurable: true, writable: true });
}

beforeEach(() => {
	sessionStorage.clear();
	html.className = "";
	document.head.innerHTML = "";
	history.replaceState(null, "", "/docs?tab=a");
	navType = "navigate";
	scrollY = 0;
	scrollHeight = 5000;
	scrolled = [];
	rafs = [];
	expectSupported = false;
	define(performance, "getEntriesByType", (t: string) =>
		t === "navigation" && navType ? [{ type: navType }] : []
	);
	Object.defineProperty(globalThis, "scrollY", { get: () => scrollY, configurable: true });
	g.scrollTo = (_x: number, y: number) => {
		scrolled.push(y);
		scrollY = y;
	};
	define(globalThis, "innerHeight", 1000);
	Object.defineProperty(html, "scrollHeight", { get: () => scrollHeight, configurable: true });
	g.requestAnimationFrame = (fn: () => void) => rafs.push(fn);
	const create = document.createElement.bind(document);
	document.createElement = ((tag: string, o?: ElementCreationOptions) => {
		const el = create(tag, o);
		if (tag === "link")
			define(el, "relList", { supports: (r: string) => r === "expect" && expectSupported });
		return el;
	}) as typeof document.createElement;
});

const pagehide = () => window.dispatchEvent(new Event("pagehide"));

describe("scrollRestoreHead", () => {
	it("saves the position per URL on pagehide", () => {
		run(scrollRestoreHead());
		scrollY = 1234;
		pagehide();
		expect(sessionStorage.getItem(KEY)).toBe("1234");
		expect(history.scrollRestoration).toBe("manual");
	});

	it("restores a reload once the document is parsed", () => {
		sessionStorage.setItem(KEY, "1500");
		navType = "reload";
		run(scrollRestoreHead());
		expect(scrolled).toEqual([]);
		document.dispatchEvent(new Event("DOMContentLoaded"));
		expect(scrolled).toEqual([1500]);
	});

	it("restores a back/forward navigation", () => {
		sessionStorage.setItem(KEY, "800");
		navType = "back_forward";
		run(scrollRestoreHead());
		document.dispatchEvent(new Event("DOMContentLoaded"));
		expect(scrolled).toEqual([800]);
	});

	it("never restores a fresh navigation", () => {
		sessionStorage.setItem(KEY, "1500");
		run(scrollRestoreHead());
		document.dispatchEvent(new Event("DOMContentLoaded"));
		window.dispatchEvent(new Event("load"));
		expect(scrolled).toEqual([]);
		expect(html.hasAttribute("data-ca-restoring")).toBe(false);
	});

	it("ignores a position stored for another URL", () => {
		sessionStorage.setItem("ca-scroll:/other?tab=a", "1500");
		navType = "reload";
		run(scrollRestoreHead());
		document.dispatchEvent(new Event("DOMContentLoaded"));
		expect(scrolled).toEqual([]);
	});

	it("retries on load while the page is still too short", () => {
		sessionStorage.setItem(KEY, "3000");
		navType = "reload";
		scrollHeight = 2000;
		run(scrollRestoreHead());
		document.dispatchEvent(new Event("DOMContentLoaded"));
		scrollHeight = 5000;
		window.dispatchEvent(new Event("load"));
		expect(scrolled).toEqual([3000, 3000]);
	});

	it("hides the page while restoring where render cannot be blocked, then reveals it", () => {
		sessionStorage.setItem(KEY, "1500");
		navType = "reload";
		run(scrollRestoreHead());
		expect(html.hasAttribute("data-ca-restoring")).toBe(true);
		document.dispatchEvent(new Event("DOMContentLoaded"));
		expect(html.hasAttribute("data-ca-restoring")).toBe(false);
	});

	it("does not hide the page where <link rel=expect> blocks render", () => {
		sessionStorage.setItem(KEY, "1500");
		navType = "reload";
		expectSupported = true;
		run(scrollRestoreHead());
		expect(html.hasAttribute("data-ca-restoring")).toBe(false);
	});

	it("ships a render-blocking expect link and the guard style, and honours the end id", () => {
		const head = scrollRestoreHead({ end: "page-end" });
		expect(head).toContain('<link rel="expect" href="#page-end" blocking="render">');
		expect(head).toContain("html[data-ca-restoring]");
		expect(head.length).toBeLessThan(1000);
	});
});

describe("firstPaintGuardHead", () => {
	it("marks <html> and removes the mark after two animation frames", () => {
		run(firstPaintGuardHead());
		expect(html.hasAttribute("data-ca-loading")).toBe(true);
		expect(rafs.length).toBe(1);
		rafs.shift()?.();
		expect(html.hasAttribute("data-ca-loading")).toBe(true);
		rafs.shift()?.();
		expect(html.hasAttribute("data-ca-loading")).toBe(false);
	});

	it("turns transitions and entrance animations off while marked, without a replay", () => {
		const head = firstPaintGuardHead();
		expect(head).toMatch(/html\[data-ca-loading\][^{]*\{[^}]*transition:\s*none\s*!important/);
		expect(head).toMatch(/animation-duration:\s*0s\s*!important/);
		expect(head).not.toMatch(/animation:\s*none/);
	});
});
