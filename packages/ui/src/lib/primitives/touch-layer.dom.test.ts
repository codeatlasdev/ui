import { afterEach, beforeEach, describe, expect, it, mock, spyOn } from "bun:test";
import { createRawSnippet, tick } from "svelte";
import { render } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import Dialog from "../components/Dialog/Dialog.svelte";
import Drawer from "../components/Drawer/Drawer.svelte";
import MobilePane from "../components/MobilePane/MobilePane.svelte";
import Sheet from "../components/Sheet/Sheet.svelte";
import { viewport } from "../stores/viewport.svelte.ts";
import { type LayerHandle, openLayer } from "./layer.ts";

// #2866: a layer got shorter with the keyboard and left the tapped field under its fold.
let visual: EventTarget & { height: number; offsetTop: number; pageTop: number; scale: number };
beforeEach(() => {
	visual = Object.assign(new EventTarget(), { height: 800, offsetTop: 0, pageTop: 0, scale: 1 });
	Object.defineProperty(window, "visualViewport", { value: visual, configurable: true });
});
afterEach(() => {
	viewport.init()();
	Reflect.deleteProperty(window, "visualViewport");
	mock.restore();
});

const children = createRawSnippet(() => ({ render: () => '<input aria-label="Name" />' }));
const field = () => document.querySelector("input") as HTMLInputElement;
const layers = { Sheet, Dialog, Drawer, MobilePane };

function touchScreen() {
	const media = globalThis.matchMedia;
	spyOn(globalThis, "matchMedia").mockImplementation((query) =>
		query === "(pointer: coarse)" ? ({ matches: true } as MediaQueryList) : media(query)
	);
}
const loaded = async () => {
	await import("./touch-layer.ts");
	await new Promise(requestAnimationFrame);
};

/** The listener is there some frames after the layer: on a busy machine the event can come first. */
async function shown(show: ReturnType<typeof spyOn>) {
	for (let i = 0; i < 60 && !show.mock.calls.length; i++) await new Promise(requestAnimationFrame);
	expect(show).toHaveBeenCalledWith({ block: "nearest" });
}

async function open(name: keyof typeof layers, ios = false) {
	spyOn(Object.getPrototypeOf(CSS), "supports").mockReturnValue(ios);
	touchScreen();
	render(layers[name] as never, { open: true, title: "New", children } as never);
	await import("../actions/ios-keyboard.ts");
	await loaded();
	await tick();
}

describe("a layer under the on-screen keyboard", () => {
	for (const name of Object.keys(layers) as (keyof typeof layers)[]) {
		it(`${name}: shows the focused field again when the keyboard takes its room`, async () => {
			await open(name);
			field().focus();
			const show = spyOn(field(), "scrollIntoView").mockReturnValue(undefined);
			visual.height = 480;
			visual.dispatchEvent(new Event("resize"));
			await shown(show);
		});

		it(`${name}: a tap focuses the field without moving the page on an iPhone`, async () => {
			await open(name, true);
			const focus = spyOn(field(), "focus");
			for (const type of ["touchstart", "touchend"])
				field().dispatchEvent(
					Object.assign(new Event(type, { bubbles: true, cancelable: true }), {
						changedTouches: [{ clientX: 10, clientY: 10 }],
						touches: [{ clientX: 10, clientY: 10 }],
					})
				);
			expect(focus).toHaveBeenCalledTimes(1);
			expect(focus).toHaveBeenCalledWith({ preventScroll: true });
		});
	}

	// The module comes from the network when the first layer opens: the keyboard can be up before it (#2901).
	it("a field the keyboard covered before the module loaded is shown when it loads", async () => {
		spyOn(Object.getPrototypeOf(CSS), "supports").mockReturnValue(false);
		touchScreen();
		render(Sheet as never, { open: true, title: "New", children } as never);
		field().focus();
		const show = spyOn(field(), "scrollIntoView").mockReturnValue(undefined);
		visual.height = 480;
		visual.dispatchEvent(new Event("resize"));
		expect(show).not.toHaveBeenCalled();
		await shown(show);
	});

	// The pane and its layer both listen: the second one read the opacity the first had just written.
	it("a field focused by a script is visible again two frames later", async () => {
		await open("MobilePane", true);
		field().focus();
		for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
		expect(field().style.opacity).toBe("");
	});
});

// The list went on under the keyboard: anchored by CSS, nothing had measured the visible part of the screen.
describe("a list beside its field", () => {
	it("takes the room the keyboard leaves, and brings the field up when that is too little", async () => {
		touchScreen();
		const anchor = document.body.appendChild(document.createElement("button"));
		const list = document.body.appendChild(document.createElement("div"));
		Object.assign(list, { showPopover() {}, hidePopover() {} });
		list.append(document.createElement("input"));
		let top = 100;
		spyOn(anchor, "getBoundingClientRect").mockImplementation(() => new DOMRect(0, top, 300, 40));
		spyOn(list, "getBoundingClientRect").mockImplementation(
			() => new DOMRect(0, top + 44, 300, 300)
		);
		const up = spyOn(anchor, "scrollIntoView").mockImplementation(() => void (top = 60));
		const layer = openLayer(list, { kind: "popover", anchor });
		await loaded();
		const room = () => list.style.getPropertyValue("--ca-available-height");
		expect(room()).toBe("648px");
		list.querySelector("input")?.focus();
		visual.height = 480;
		visual.dispatchEvent(new Event("resize"));
		expect(room()).toBe("328px");
		expect(up).not.toHaveBeenCalled();
		top = 400;
		visual.dispatchEvent(new Event("resize"));
		expect(up).toHaveBeenCalledWith({ block: "start" });
		expect(room()).toBe("368px");
		layer.close();
	});
});

// Chrome 126 and later sends Android's Back as a close request: the layer swallowed it and stayed open.
describe("Android's Back", () => {
	const layers: LayerHandle[] = [];
	afterEach(() => {
		while (layers.length) layers.pop()?.close();
		Reflect.deleteProperty(window, "CloseWatcher");
	});
	async function layer(kind: "modal" | "popover", history = true) {
		touchScreen();
		const el = document.createElement(kind === "modal" ? "dialog" : "div");
		Object.assign(el, { showPopover() {}, hidePopover() {} });
		document.body.append(el);
		const onDismiss = mock();
		layers.push(openLayer(el, { kind, onDismiss, history }));
		await loaded();
		return { el, onDismiss };
	}
	const escape = (el: Element) =>
		el.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));

	it("closes a modal, and an Escape key closes it once", async () => {
		const { el, onDismiss } = await layer("modal");
		const request = new Event("cancel", { cancelable: true });
		el.dispatchEvent(request);
		expect(onDismiss.mock.calls).toEqual([["escape"]]);
		// The element stays for the exit animation: its owner closes it.
		expect(request.defaultPrevented).toBe(true);
		escape(el);
		el.dispatchEvent(new Event("cancel", { cancelable: true }));
		expect(onDismiss).toHaveBeenCalledTimes(2);
	});

	// The selection is in the URL: a dismissal called the app's `goto`, and Back went round between the two (#2870).
	it("is the app's navigation for a layer that keeps no history", async () => {
		const { el, onDismiss } = await layer("modal", false);
		expect(el.getAttribute("closedby")).toBe("none");
		el.dispatchEvent(new Event("cancel", { cancelable: true }));
		expect(onDismiss).not.toHaveBeenCalled();
		escape(el);
		expect(onDismiss).toHaveBeenCalledTimes(1);
	});

	it("closes a menu, again after a refusal, and lets go when it closes", async () => {
		const watchers: { onclose?: (e: Event) => void; destroyed?: boolean }[] = [];
		Object.assign(window, {
			CloseWatcher: class {
				destroyed = false;
				constructor() {
					watchers.push(this);
				}
				destroy() {
					this.destroyed = true;
				}
			},
		});
		const { onDismiss } = await layer("popover");
		watchers.at(-1)?.onclose?.(new Event("close"));
		watchers.at(-1)?.onclose?.(new Event("close"));
		expect(onDismiss.mock.calls).toEqual([["escape"], ["escape"]]);
		layers.pop()?.close();
		expect(watchers.at(-1)?.destroyed).toBe(true);
	});
});
