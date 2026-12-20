import { describe, expect, it } from "bun:test";
import { defineRoutes } from "../../src/lib/utils/routes";
import { createTabMemory, decideTab, tabOf } from "../../src/lib/utils/tab-memory";

const roots = ["/", "/a", "/b"];

describe("tabOf (#1104)", () => {
	it("is the longest root that is the path or a parent of it", () => {
		expect(tabOf(roots, "/a/x/y")).toBe("/a");
		expect(tabOf(roots, "/a")).toBe("/a");
		expect(tabOf(roots, "/")).toBe("/");
	});
	it("does not let the root tab swallow every route", () => {
		expect(tabOf(roots, "/settings")).toBeUndefined();
		expect(tabOf(roots, "/ab")).toBeUndefined();
	});
});

describe("trailing-slash routes (static hosting)", () => {
	const roots = ["/app/users/", "/app/reports/"];
	it("a page under a root with a trailing slash belongs to its tab", () => {
		expect(tabOf(roots, "/app/users/new/")).toBe("/app/users/");
		expect(tabOf(roots, "/app/usersx/")).toBeUndefined();
	});
	it("returns to the deeper screen the tab was left on", () => {
		const mem = {};
		expect(decideTab(mem, roots, "/app/users/new/", "/app/reports/", 120)).toEqual({
			to: "/app/reports/",
			scroll: 0,
		});
		expect(decideTab(mem, roots, "/app/reports/", "/app/users/", 0)).toEqual({
			to: "/app/users/new/",
			scroll: 120,
		});
	});
});

describe("decideTab (#1104)", () => {
	it("returns to the last screen of a tab with its scroll", () => {
		const mem = {};
		expect(decideTab(mem, roots, "/a/x", "/b", 420)).toEqual({ to: "/b", scroll: 0 });
		expect(decideTab(mem, roots, "/b", "/a", 10)).toEqual({ to: "/a/x", scroll: 420 });
	});
	it("tapping the active tab below its root goes to the root", () => {
		expect(decideTab({}, roots, "/a/x", "/a", 50)).toEqual({ to: "/a", scroll: 0 });
	});
	it("tapping the active tab at its root scrolls to the top", () => {
		expect(decideTab({}, roots, "/a", "/a", 50)).toEqual({ top: true });
	});
	it("leaves a link that is not a tab root alone", () => {
		const mem = {};
		expect(decideTab(mem, roots, "/a/x", "/a/y", 5)).toEqual({ to: "/a/y", scroll: 0 });
		expect(decideTab(mem, roots, "/b", "/a", 0)).toEqual({ to: "/a", scroll: 0 });
	});
	it("does not remember a screen outside every tab", () => {
		const mem = {};
		decideTab(mem, roots, "/settings", "/a", 9);
		expect(mem).toEqual({});
	});
});

describe("createTabMemory (#1104)", () => {
	const memoryStorage = () => {
		const data = new Map<string, string>();
		return {
			getItem: (k: string) => data.get(k) ?? null,
			setItem: (k: string, v: string) => void data.set(k, v),
		};
	};
	const now = (fn: () => void) => fn();

	it("keeps the stacks in storage across instances", async () => {
		const storage = memoryStorage();
		const view = { get: () => 300, set: () => {} };
		const calls: string[] = [];
		const go = (p: string) => void calls.push(p);
		await createTabMemory({ roots, storage, scroll: view, after: now }).visit("/a/x", "/b", go);
		await createTabMemory({ roots, storage, scroll: view, after: now }).visit("/b", "/a", go);
		expect(calls).toEqual(["/b", "/a/x"]);
	});
	it("restores the scroll after the route changed", async () => {
		const set: number[] = [];
		const mem = createTabMemory({
			roots,
			storage: null,
			scroll: { get: () => 77, set: (y: number) => void set.push(y) },
			after: now,
		});
		await mem.visit("/a/x", "/b", async () => {});
		await mem.visit("/b", "/a", async () => {});
		expect(set).toEqual([77]);
	});
	it("scrolls to the top when the active tab is tapped at its root", async () => {
		const set: number[] = [];
		const mem = createTabMemory({
			roots,
			storage: null,
			scroll: { get: () => 5, set: (y: number) => void set.push(y) },
		});
		const went: string[] = [];
		await mem.visit("/a", "/a", (p) => void went.push(p));
		expect(went).toEqual([]);
		expect(set).toEqual([0]);
	});
	it("navigate() reads the current route when the tap lands", async () => {
		const mem = createTabMemory({ roots, storage: null, scroll: { get: () => 0, set: () => {} } });
		let at = "/a/x";
		const went: string[] = [];
		const go = mem.navigate(
			(p) => void went.push(p),
			() => at
		);
		await go("/a");
		at = "/a";
		await go("/b");
		expect(went).toEqual(["/a", "/b"]);
	});
	it("a link (sidebar, panel, More row) goes exactly where it points (#1884)", async () => {
		const set: number[] = [];
		const mem = createTabMemory({
			roots,
			storage: null,
			scroll: { get: () => 9, set: (y) => void set.push(y) },
			after: (fn) => fn(),
		});
		let at = "/b/deep";
		const went: string[] = [];
		const go = mem.navigate(
			(p) => void went.push(p),
			() => at
		);
		await go("/a", "tab"); // a tap on tab A: tab B remembers /b/deep
		at = "/a";
		await go("/b", "link"); // tab B's root: the link's href, not the remembered /b/deep
		at = "/b";
		await go("/b", "link"); // the root you are on: navigates, does not only scroll to the top
		expect(went).toEqual(["/a", "/b", "/b"]);
		expect(set).toEqual([]);
	});
	it("takes tab roots from a route registry", async () => {
		const routes = defineRoutes({
			"/a": { title: "A", tab: true },
			"/b": { title: "B", tab: true },
		});
		const mem = createTabMemory({
			roots: routes,
			storage: null,
			scroll: { get: () => 0, set: () => {} },
		});
		const went: string[] = [];
		await mem.visit("/a/x", "/a", (p) => void went.push(p));
		expect(went).toEqual(["/a"]);
	});
});
