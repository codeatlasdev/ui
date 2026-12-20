import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import {
	loadTurnstile,
	resetTurnstileLoader,
	TURNSTILE_SRC,
	type TurnstileApi,
} from "../../src/lib/forms/turnstile-loader.js";

// A minimal document: happy-dom refuses to load a remote script and fires `error` the moment the tag is
// connected, so the load/error paths the loader exists for could not be driven there. Here the test fires them.
class FakeScript extends EventTarget {
	src = "";
	async = false;
	defer = false;
	nonce = "";
	readonly attrs = new Map<string, string>();
	setAttribute(name: string, value: string) {
		this.attrs.set(name, value);
	}
	remove() {
		head.children = head.children.filter((s) => s !== this);
	}
}
const head = {
	children: [] as FakeScript[],
	append(s: FakeScript) {
		this.children.push(s);
	},
};
const g = globalThis as { document?: unknown; window?: unknown; turnstile?: unknown };
const scripts = () => head.children.filter((s) => s.attrs.has("data-ca-turnstile"));

beforeEach(() => {
	g.document = { createElement: () => new FakeScript(), head };
	g.window = globalThis;
});
afterEach(() => {
	head.children = [];
	delete g.document;
	delete g.window;
	delete g.turnstile;
	resetTurnstileLoader();
});

describe("loadTurnstile", () => {
	it("injects the explicit-render script once, however many callers wait", async () => {
		const a = loadTurnstile();
		const b = loadTurnstile();
		expect(scripts()).toHaveLength(1);
		const [s] = scripts();
		expect(s.src).toBe(TURNSTILE_SRC);
		expect(s.src).toContain("render=explicit");
		expect(s.async).toBe(true);
		g.turnstile = { render() {} };
		s.dispatchEvent(new Event("load"));
		expect(await a).toBe(await b);
	});

	it("resolves immediately when the vendor API is already on the page", async () => {
		const api: TurnstileApi = { render: () => "w", reset() {}, remove() {} };
		g.turnstile = api;
		expect(await loadTurnstile()).toBe(api);
		expect(scripts()).toHaveLength(0);
	});

	it("rejects when the script fails and a later call retries with a fresh tag", async () => {
		const first = loadTurnstile();
		scripts()[0].dispatchEvent(new Event("error"));
		await expect(first).rejects.toThrow(/turnstile/i);
		expect(scripts()).toHaveLength(0);
		const second = loadTurnstile();
		expect(scripts()).toHaveLength(1);
		g.turnstile = { render() {} };
		scripts()[0].dispatchEvent(new Event("load"));
		await expect(second).resolves.toBeTruthy();
	});

	it("rejects a script that loads without the vendor API, and the next call retries", async () => {
		const first = loadTurnstile();
		scripts()[0].dispatchEvent(new Event("load"));
		await expect(first).rejects.toThrow(/without window.turnstile/);
		void loadTurnstile();
		expect(scripts()).toHaveLength(2);
	});

	it("passes a CSP nonce to the tag", () => {
		void loadTurnstile({ nonce: "abc123" });
		expect(scripts()[0].nonce).toBe("abc123");
	});
});
