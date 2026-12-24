import { afterEach, describe, expect, it, spyOn } from "bun:test";
import { type LayerHandle, openLayer } from "../primitives/layer.js";
import { type OverlayBridge, bridgeOverlaysToHistory } from "./overlay-history.js";

/**
 * The Navigation API as Chromium runs it: `traverseTo` moves to the entry in a later task, settles
 * `finished` and runs its continuations, and only then fires `popstate` (measured, #2208); Back is a `popstate` on the previous entry. An entry's
 * key survives a reload.
 */
function fakeNavigation() {
	const keys = ["page"];
	let index = 0;
	/** As the browsers fire them: the entry changes, then `popstate`. */
	const move = (to: number) => {
		const from = { index };
		index = to;
		navigation.dispatchEvent(
			Object.assign(new Event("currententrychange"), { navigationType: "traverse", from })
		);
		window.dispatchEvent(new PopStateEvent("popstate"));
	};
	let activation: { navigationType: string; from: { index: number } } | undefined;
	const api = {
		get currentEntry() {
			return { key: keys[index], index };
		},
		get canGoForward() {
			return index < keys.length - 1;
		},
		get activation() {
			return activation;
		},
		traverseTo(key: string) {
			const finished = new Promise<void>((resolve) =>
				setTimeout(() => {
					index = keys.indexOf(key);
					resolve();
					setImmediate(() => window.dispatchEvent(new PopStateEvent("popstate")));
				})
			);
			return { committed: finished, finished };
		},
	};
	const navigation = Object.defineProperties(
		new EventTarget(),
		Object.getOwnPropertyDescriptors(api)
	);
	Object.defineProperty(window, "navigation", { value: navigation, configurable: true });
	return {
		push() {
			keys.splice(index + 1, keys.length, `entry-${keys.length}`);
			index = keys.length - 1;
		},
		back: () => move(index - 1),
		go: (delta: number) => setTimeout(() => move(index + delta)),
		index: () => index,
		/** A new document on the entry `at`, reached from the entry `from`. */
		land(at: number, from: number, navigationType = "traverse") {
			index = at;
			activation = { navigationType, from: { index: from } };
		},
		/** A link to another page was followed; returns what cancels it. */
		leave() {
			const cancel = new AbortController();
			const followed = Object.assign(new Event("navigate"), {
				destination: { sameDocument: false },
				downloadRequest: null,
				signal: cancel.signal,
			});
			navigation.dispatchEvent(followed);
			return () => cancel.abort();
		},
	};
}

/** Enough 0 ms ticks for a traversal, its `popstate` and the bridge's next push. */
const settle = async () => {
	for (let i = 0; i < 5; i++) await new Promise((resolve) => setTimeout(resolve));
};

let bridge: OverlayBridge | undefined;
const handles: LayerHandle[] = [];
afterEach(() => {
	bridge?.();
	for (const h of handles.splice(0)) h.close();
	Reflect.deleteProperty(window, "navigation");
	sessionStorage.clear();
	document.body.replaceChildren();
});

/** A history-backed modal layer; `dismissed` records the layers Back closed. */
function modal(name: string, dismissed: string[]) {
	const dialog = document.createElement("dialog");
	document.body.append(dialog);
	const handle = openLayer(dialog, {
		kind: "modal",
		onDismiss: () => {
			dismissed.push(name);
			handle.close();
		},
	});
	handles.push(handle);
	return handle;
}

describe("bridgeOverlaysToHistory after a reload", () => {
	it("steps out of an overlay entry whose router state the reload emptied (#1792)", async () => {
		// SvelteKit keeps the count in `page.state` and, on start after a reload, gives back `{}` and
		// rewrites the entry's `history.state` with its own keys only (which also drops its navigation state).
		const nav = fakeNavigation();
		let routerState = 0;
		const adapter = {
			push(n: number) {
				routerState = n;
				history.pushState({ router: n }, "");
				nav.push();
			},
			isStaleEntry: () => routerState > 0,
		};
		bridge = bridgeOverlaysToHistory(adapter);
		modal("sheet", []);
		await settle();
		bridge();
		routerState = 0;
		history.replaceState({ router: 0 }, "");
		const back = spyOn(history, "back").mockImplementation(() => {});
		bridge = bridgeOverlaysToHistory(adapter);
		expect(back).toHaveBeenCalledTimes(1);
		back.mockRestore();
	});
});

describe("bridgeOverlaysToHistory with the Navigation API", () => {
	it("leaves a history={false} question open when a router undoes a cancelled Back (#2850)", async () => {
		const nav = fakeNavigation();
		nav.push();
		bridge = bridgeOverlaysToHistory({ push: nav.push });
		const dismissed: string[] = [];
		const dialog = document.createElement("dialog");
		document.body.append(dialog);
		// The guard's dialog opens in the router's hook; the router then goes forward again, a `popstate` too.
		nav.back();
		handles.push(
			openLayer(dialog, { kind: "modal", history: false, onDismiss: () => dismissed.push("guard") })
		);
		nav.go(1);
		await settle();
		expect(dismissed).toEqual([]);
	});

	it("keeps a layer opened in the frame another closes (#1843)", async () => {
		const nav = fakeNavigation();
		bridge = bridgeOverlaysToHistory({ push: nav.push });
		const dismissed: string[] = [];
		const sheet = modal("sheet", dismissed);
		await settle();
		sheet.close();
		modal("dialog", dismissed);
		await settle();
		expect(dismissed).toEqual([]);
		expect(bridge.entries()).toBe(1);
		nav.back();
		await settle();
		expect(dismissed).toEqual(["dialog"]);
		expect(bridge.entries()).toBe(0);
	});

	it("a close and a navigation in one handler give the entry back once (#2209)", async () => {
		const nav = fakeNavigation();
		nav.push();
		const go = spyOn(history, "go").mockImplementation((delta = 0) => void nav.go(delta));
		bridge = bridgeOverlaysToHistory({ push: nav.push });
		const dialog = modal("dialog", []);
		await settle();
		expect(nav.index()).toBe(2);
		dialog.close();
		await bridge.unwind();
		await settle();
		expect(nav.index()).toBe(1);
		expect(bridge.entries()).toBe(0);
		go.mockRestore();
	});

	it("closing the top layer by button keeps the one below (#1792)", async () => {
		const nav = fakeNavigation();
		bridge = bridgeOverlaysToHistory({ push: nav.push });
		const dismissed: string[] = [];
		modal("below", dismissed);
		await settle();
		modal("top", dismissed).close();
		await settle();
		expect(dismissed).toEqual([]);
		expect(bridge.entries()).toBe(1);
		nav.back();
		await settle();
		expect(dismissed).toEqual(["below"]);
	});

	it("a link in the layer that closes it leaves the page alone (#2779)", async () => {
		// The browser runs the click handlers, their microtasks, and only then follows the link. A traversal started
		// in between made WebKit drop the page the link was on.
		const nav = fakeNavigation();
		bridge = bridgeOverlaysToHistory({ push: nav.push });
		const menu = modal("menu", []);
		await settle();
		menu.close();
		await Promise.resolve();
		const cancel = nav.leave();
		await settle();
		expect(nav.index()).toBe(1);
		// The visitor stays after all: the entry of the closed menu is given back.
		cancel();
		await settle();
		expect(nav.index()).toBe(0);
		expect(bridge.entries()).toBe(0);
	});

	it("leaves the reader where they were on an iPhone, however the layer closes (#2791)", async () => {
		// The body is pinned while a layer is open, so the page reads 0. A browser stores the position of an entry when the
		// next one is pushed and puts it back on a traversal; a router keeps a copy of its own.
		const agent = navigator.userAgent;
		Object.defineProperty(navigator, "userAgent", { value: "iPhone", configurable: true });
		const nav = fakeNavigation();
		let stored = -1;
		const restore = () => window.scrollTo(0, stored);
		window.addEventListener("popstate", restore);
		bridge = bridgeOverlaysToHistory({
			push() {
				stored = document.body.style.position === "fixed" ? 0 : window.scrollY;
				nav.push();
			},
		});
		window.scrollTo(0, 1500);
		const menu = modal("menu", []);
		await settle();
		menu.close();
		await settle();
		expect(stored).toBe(1500);
		expect(window.scrollY).toBe(1500);
		window.removeEventListener("popstate", restore);
		window.scrollTo(0, 0);
		Object.defineProperty(navigator, "userAgent", { value: agent, configurable: true });
	});
});

describe("Forward after leaving from an open menu (#2863)", () => {
	/** `page, overlay entry, next page`: what a link in an open menu leaves behind. */
	async function left(entries = ["page", "overlay", "next"]) {
		const nav = fakeNavigation();
		while (entries.length > 1 && nav.index() < entries.length - 1) nav.push();
		sessionStorage.setItem("ca-overlay-entries", JSON.stringify(["entry-1"]));
		const back = spyOn(history, "back").mockImplementation(() => void nav.go(-1));
		const forward = spyOn(history, "forward").mockImplementation(() => void nav.go(1));
		return { nav, restore: () => (back.mockRestore(), forward.mockRestore()) };
	}

	const loads: [string, number, string, number][] = [
		["a Forward onto it goes on", 0, "traverse", 2],
		["a Back onto it goes on back", 2, "traverse", 0],
		["a reload on it steps back once", 1, "reload", 0],
	];
	it.each(loads)("on load: %s", async (_, from, type, ends) => {
		const { nav, restore } = await left();
		nav.land(1, from, type);
		bridge = bridgeOverlaysToHistory({ push: nav.push });
		await settle();
		expect(nav.index()).toBe(ends);
		restore();
	});

	it("on load: with nothing ahead a Forward steps back", async () => {
		const { nav, restore } = await left(["page", "overlay"]);
		nav.land(1, 0);
		bridge = bridgeOverlaysToHistory({ push: nav.push });
		await settle();
		expect(nav.index()).toBe(0);
		restore();
	});

	it("inside a document, one Forward and one Back cross it", async () => {
		const { nav, restore } = await left();
		nav.land(0, 2);
		bridge = bridgeOverlaysToHistory({ push: nav.push });
		nav.go(1);
		await settle();
		expect(nav.index()).toBe(2);
		nav.go(-1);
		await settle();
		expect(nav.index()).toBe(0);
		restore();
	});

	it("a page restored from the back/forward cache on it steps on", async () => {
		const { nav, restore } = await left();
		nav.land(0, 2);
		bridge = bridgeOverlaysToHistory({ push: nav.push });
		nav.land(1, 2);
		window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: true }));
		await settle();
		expect(nav.index()).toBe(0);
		restore();
	});
});
