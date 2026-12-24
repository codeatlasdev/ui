import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { navigationTransition } from "../../src/lib/kit/navigation-transition.js";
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

describe("two transitions at once (#2653)", () => {
	it("the first one to end does not take the direction of the second", async () => {
		install(true);
		const first = viewTransition(() => {}, { types: ["push"] });
		const endFirst = finish;
		const second = viewTransition(() => {}, { types: ["pop"] });
		const endSecond = finish;
		endFirst();
		await first;
		expect(attr).toBe("pop");
		endSecond();
		await second;
		expect(attr).toBeNull();
	});

	it("one with no type does not run under the type of the one before", async () => {
		install(true);
		const first = viewTransition(() => {}, { types: ["push"] });
		const endFirst = finish;
		const second = viewTransition(() => {});
		expect(attr).toBeNull();
		endFirst();
		finish();
		await Promise.all([first, second]);
	});
});

// Safari 18.0 and 18.1, Chrome 111 to 124: `startViewTransition` takes a function and throws on an object.
describe("a browser with only the callback form (#2654)", () => {
	it("still runs the update, once, with the type on the root", async () => {
		install(true);
		let ran = 0;
		doc.startViewTransition = (update: unknown) => {
			if (typeof update !== "function") throw new TypeError("not of type 'Function'");
			return { finished: Promise.resolve(update()) };
		};
		const p = viewTransition(() => void ran++, { types: ["push"] });
		expect(attr).toBe("push");
		await p;
		expect(ran).toBe(1);
		expect(attr).toBeNull();
	});

	it("an update that fails rejects, and is not run again", async () => {
		install(true);
		let ran = 0;
		doc.startViewTransition = (update: unknown) => {
			if (typeof update !== "function") throw new TypeError("not of type 'Function'");
			return { finished: update() };
		};
		const p = viewTransition(() => {
			ran++;
			throw new Error("no page");
		});
		await expect(p).rejects.toThrow("no page");
		expect(ran).toBe(1);
	});
});

describe("navigationTransition (#2854)", () => {
	it("lets the router swap the page before the navigation completes", async () => {
		for (const [supported, less] of [
			[true, false],
			[true, true],
			[false, false],
		]) {
			install(supported);
			reduced = less;
			let swapped = () => {};
			const complete = new Promise<void>((r) => (swapped = r));
			// SvelteKit: await the hook's promise, then swap the page, which resolves `complete`.
			await navigationTransition({ complete });
			swapped();
			await complete;
		}
		// Only the browser with the API and no reduced motion started a transition.
		expect(started).toHaveLength(1);
	});
});
