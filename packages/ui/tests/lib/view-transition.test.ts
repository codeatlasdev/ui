import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { viewTransition, vtName } from "../../src/lib/motion/view-transition.js";

// #1015: one place that starts a view transition: off under reduced motion, off where the browser has
// none, typed (`push`, `pop`, `tab`) so the CSS can pick a direction, and a checked name for an element.
const g = globalThis as unknown as Record<string, unknown>;
let reduced: boolean;
let started: { types?: string[] }[];
let attr: string | null;
let finish: () => void;
let doc: {
	startViewTransition?: unknown;
	documentElement: { setAttribute(k: string, v: string): void; removeAttribute(k: string): void };
};
const saved = { document: g.document, matchMedia: g.matchMedia };

function install(supported: boolean) {
	attr = null;
	doc = {
		documentElement: {
			setAttribute: (_k, v) => {
				attr = v;
			},
			removeAttribute: () => {
				attr = null;
			},
		},
	};
	if (supported)
		doc.startViewTransition = (arg: { update: () => Promise<void>; types?: string[] }) => {
			started.push({ types: arg.types });
			const done = new Promise<void>((r) => {
				finish = r;
			});
			const updateCallbackDone = Promise.resolve(arg.update());
			return {
				finished: done,
				updateCallbackDone,
				ready: Promise.resolve(),
				types: new Set(arg.types),
			};
		};
	g.document = doc;
	g.matchMedia = () => ({ matches: reduced });
}

beforeEach(() => {
	reduced = false;
	started = [];
});
afterEach(() => {
	g.document = saved.document;
	g.matchMedia = saved.matchMedia;
});

describe("viewTransition (#1015)", () => {
	it("runs the update inside a view transition and resolves when it finishes", async () => {
		install(true);
		let ran = false;
		const p = viewTransition(() => {
			ran = true;
		});
		await Promise.resolve();
		expect(ran).toBe(true);
		expect(started).toHaveLength(1);
		finish();
		await p;
	});

	it("passes the types, and marks the root with them while it runs (for browsers without `types`)", async () => {
		install(true);
		const p = viewTransition(() => {}, { types: ["push"] });
		expect(started[0].types).toEqual(["push"]);
		expect(attr).toBe("push");
		finish();
		await p;
		expect(attr).toBeNull();
	});

	it("under reduced motion it only runs the update", async () => {
		install(true);
		reduced = true;
		let ran = false;
		await viewTransition(
			() => {
				ran = true;
			},
			{ types: ["pop"] }
		);
		expect(ran).toBe(true);
		expect(started).toHaveLength(0);
	});

	it("`skip` only runs the update", async () => {
		install(true);
		let ran = false;
		await viewTransition(
			() => {
				ran = true;
			},
			{ skip: true }
		);
		expect(ran).toBe(true);
		expect(started).toHaveLength(0);
	});

	it("without the View Transitions API it only runs the update", async () => {
		install(false);
		let ran = false;
		await viewTransition(async () => {
			ran = true;
		});
		expect(ran).toBe(true);
	});

	it("a failing update rejects, transition or not", async () => {
		install(false);
		await expect(viewTransition(() => Promise.reject(new Error("boom")))).rejects.toThrow("boom");
	});
});

describe("vtName (#1015)", () => {
	it("is the style declaration of a valid name", () => {
		expect(vtName("plan-cover")).toBe("view-transition-name: plan-cover");
		expect(vtName("card_1")).toBe("view-transition-name: card_1");
	});

	it("refuses a name CSS would not take, and `none`", () => {
		for (const bad of ["", "1card", "a b", "a;color:red", "none", "auto"])
			expect(() => vtName(bad), bad).toThrow(/view-transition-name/);
	});
});
