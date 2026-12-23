import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { detect } from "../detectors.ts";

const real = Element.prototype.getBoundingClientRect;
const nav = Object.getOwnPropertyDescriptor(window, "navigation");
let navigation: EventTarget;
beforeEach(() => {
	Element.prototype.getBoundingClientRect = () => new DOMRect(10, 10, 80, 32);
	navigation = new EventTarget();
	Object.defineProperty(window, "navigation", { configurable: true, value: navigation });
});
afterEach(() => {
	Element.prototype.getBoundingClientRect = real;
	if (nav) Object.defineProperty(window, "navigation", nav);
	else Reflect.deleteProperty(window, "navigation");
	document.body.replaceChildren();
});

const tap = async (html: string, handlers: Record<string, (el: HTMLElement) => void>) => {
	document.body.innerHTML = html;
	const pressed: string[] = [];
	for (const [id, act] of Object.entries(handlers)) {
		const el = document.getElementById(id) as HTMLElement;
		el.addEventListener("click", () => {
			pressed.push(id);
			act(el);
		});
	}
	const found = await detect(window, { only: ["focus-after-tap"] });
	return { pressed, found: found.map((f) => f.message) };
};
const lose = (el: HTMLElement) => el.blur();
const stay = () => {};

describe("focus-after-tap", () => {
	it("reports the control that drops the focus on the body, not the one that keeps it", async () => {
		const { found } = await tap(
			`<button id="bad">Archive</button><button id="good">Star</button>`,
			{ bad: lose, good: stay }
		);
		expect(found).toEqual(['after activating "Archive" the focus is on the page body']);
	});

	it("never presses what sends a form or destroys something (#2658)", async () => {
		const { pressed } = await tap(
			`<form><button id="save">Save</button></form>
			<button id="solid" class="ca-btn ca-btn--destructive">Go</button>
			<button id="quiet" class="ca-btn ca-btn--danger">Go</button>
			<button id="variant" data-variant="destructive">Go</button>
			<button id="word">Delete project</button>
			<button id="icon" aria-label="Excluir pedido"><svg></svg></button>
			<button id="out">Sign out</button>
			<button id="star">Star</button>`,
			{
				save: stay,
				solid: stay,
				quiet: stay,
				variant: stay,
				word: stay,
				icon: stay,
				out: stay,
				star: stay,
			}
		);
		expect(pressed).toEqual(["star"]);
	});

	it("a control its activation removed lost nothing", async () => {
		const { found } = await tap(`<button id="x">Dismiss</button>`, { x: (el) => el.remove() });
		expect(found).toEqual([]);
	});

	it("does not press a control that an earlier one made inert (#2238)", async () => {
		const fold = () => document.getElementById("bar")?.setAttribute("hidden", "");
		const { pressed, found } = await tap(
			`<button id="fold">Fold</button><div id="bar"><button id="search">Search</button></div>`,
			{
				fold: () => {
					fold();
					document.getElementById("search")?.setAttribute("disabled", "");
				},
				search: lose,
			}
		);
		expect(pressed).toEqual(["fold"]);
		expect(found).toEqual([]);
	});

	it("a router that navigates moves the focus on purpose, and the check ends there (#2237)", async () => {
		const go = (el: HTMLElement) => {
			navigation.dispatchEvent(new Event("navigate"));
			lose(el);
		};
		const { pressed, found } = await tap(
			`<nav><button id="orders">Orders</button><button id="theme">Theme</button></nav>
			<main><button id="star">Star</button></main>`,
			{ orders: go, theme: lose, star: stay }
		);
		expect(pressed).toEqual(["star", "orders"]);
		expect(found).toEqual([]);
	});
});
