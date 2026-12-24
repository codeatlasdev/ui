import { afterEach, beforeEach, describe, expect, it, mock, spyOn } from "bun:test";
import { until } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import { viewport } from "../stores/viewport.svelte.ts";
import { keyboardAware } from "./keyboard-aware.ts";

/** A visual viewport the test opens a keyboard in: 800px tall, less the keyboard. */
class Visual extends EventTarget {
	height = 800;
	offsetTop = 0;
	pageTop = 0;
	scale = 1;
	keyboard(px: number) {
		this.height = 800 - px;
		this.dispatchEvent(new Event("resize"));
	}
}
let visual: Visual;
const cleanups: (() => void)[] = [];
beforeEach(() => {
	visual = new Visual();
	// happy-dom has no layout: an element ends at the bottom of the screen unless a test says otherwise.
	HTMLElement.prototype.getBoundingClientRect = () => new DOMRect(0, 740, 390, 60);
	Object.defineProperty(window, "visualViewport", { value: visual, configurable: true });
	Object.defineProperty(document.documentElement, "clientHeight", {
		value: 800,
		configurable: true,
	});
});
afterEach(() => {
	for (const c of cleanups.splice(0)) c();
	viewport.init()();
	Reflect.deleteProperty(window, "visualViewport");
	Reflect.deleteProperty(document.documentElement, "clientHeight");
	document.body.replaceChildren();
	Reflect.deleteProperty(HTMLElement.prototype, "getBoundingClientRect");
});
const attach = (id: string) => {
	const el = document.getElementById(id) as HTMLElement;
	const stop = keyboardAware()(el);
	if (stop) cleanups.push(stop);
	return el;
};
const open = async (px: number) => {
	visual.keyboard(px);
	await until(() => viewport.keyboardInset === px);
};

describe("keyboardAware (#2224)", () => {
	it("keeps the element's own padding and adds the keyboard to it", async () => {
		document.body.innerHTML = '<div id="bar" style="padding-bottom: 8px"></div>';
		const bar = attach("bar");
		expect(bar.style.paddingBottom).toBe("8px");
		await open(300);
		expect(bar.style.paddingBottom).toBe("calc(8px + var(--ca-kb-inset, 0px))");
		visual.keyboard(0);
		await until(() => !viewport.keyboardOpen);
		expect(bar.style.paddingBottom).toBe("8px");
	});

	// A reply box in the middle of a page left an empty band between itself and the keyboard (#2879).
	for (const [where, bottom, position, pad] of [
		["in full view", 290, "static", "calc(8px + max(0px, var(--ca-kb-inset, 0px) - 510px))"],
		["half covered", 700, "static", "calc(8px + max(0px, var(--ca-kb-inset, 0px) - 100px))"],
		["longer than the screen", 1400, "static", "calc(8px + var(--ca-kb-inset, 0px))"],
		["that sticks to the bottom", 290, "sticky", "calc(8px + var(--ca-kb-inset, 0px))"],
	] as const)
		it(`gives an element ${where} the part the keyboard covers`, async () => {
			document.body.innerHTML = `<div id="bar" style="padding-bottom: 8px; position: ${position}"></div>`;
			const bar = attach("bar");
			bar.getBoundingClientRect = () => new DOMRect(0, bottom - 60, 390, 60);
			await open(300);
			expect(bar.style.paddingBottom).toBe(pad);
		});

	it("pads once: the outer one, whichever was attached first", async () => {
		document.body.innerHTML =
			'<div id="pane"><div id="composer"></div></div><dialog id="layer"></dialog>';
		const composer = attach("composer");
		const pane = attach("pane");
		await open(300);
		expect(pane.style.paddingBottom).toContain("--ca-kb-inset");
		expect(composer.style.paddingBottom).toBe("");
	});

	it("a layer opened from inside a padded pane pads itself", async () => {
		document.body.innerHTML = '<div id="pane"><dialog id="layer"></dialog></div>';
		attach("pane");
		const layer = attach("layer");
		await open(300);
		expect(layer.style.paddingBottom).toContain("--ca-kb-inset");
	});

	it("attached while the keyboard is open, it pads at once", async () => {
		viewport.init();
		await open(300);
		document.body.innerHTML = '<div id="bar"></div>';
		const bar = attach("bar");
		await until(() => bar.style.paddingBottom.includes("--ca-kb-inset"));
		expect(bar.style.getPropertyValue("--ca-safe-bottom")).toBe("");
	});

	it("shows the field only after the pane took the size the keyboard left it", async () => {
		document.body.innerHTML = '<div id="pane"><input /></div>';
		const pane = attach("pane");
		const field = pane.querySelector("input") as HTMLInputElement;
		field.focus();
		const heights: string[] = [];
		const app = () => document.documentElement.style.getPropertyValue("--ca-app-h");
		spyOn(field, "scrollIntoView").mockImplementation(() => void heights.push(app()));
		visual.keyboard(300);
		expect(heights).toEqual(["500px"]);
	});

	// iOS pans the whole page to a field it focuses itself: the header of a chat left the screen and came back.
	describe("a tap on a field", () => {
		/** Only WebKit on an iPhone or iPad knows `-webkit-touch-callout`. */
		const system = (ios: boolean) =>
			spyOn(Object.getPrototypeOf(CSS), "supports").mockReturnValue(ios);
		afterEach(() => mock.restore());
		const touch = (el: Element, type: string, y: number) =>
			el.dispatchEvent(
				Object.assign(new Event(type, { bubbles: true, cancelable: true }), {
					changedTouches: [{ clientX: 10, clientY: y }],
				})
			);
		/** The part of the action only iOS downloads. */
		const arrives = async () => {
			await import("./ios-keyboard.ts");
			await import("./ios-pane.ts");
			await import("./keyboard-page.ts");
			await new Promise(requestAnimationFrame);
		};
		const tap = async (to = 10) => {
			document.body.innerHTML = '<div id="pane"><textarea></textarea><button>Send</button></div>';
			attach("pane");
			await arrives();
			const field = document.querySelector("textarea") as HTMLTextAreaElement;
			const focus = spyOn(field, "focus");
			touch(field, "touchstart", 10);
			const kept = touch(field, "touchend", to);
			return { field, focus, kept };
		};

		it("focuses it without scrolling the page, and leaves the tap to place the caret", async () => {
			system(true);
			const { focus, kept } = await tap();
			expect(focus).toHaveBeenCalledWith({ preventScroll: true });
			expect(kept).toBe(true);
		});

		it("holds the page still under a drag with nothing to scroll, only while the keyboard is open", async () => {
			system(true);
			document.body.innerHTML =
				'<dialog id="pane"><header></header><div style="overflow-y: auto"><p></p></div></dialog>';
			const pane = attach("pane");
			await arrives();
			const list = pane.querySelector("div") as HTMLElement;
			Object.defineProperty(list, "scrollHeight", { value: 900 });
			const drag = (el: Element) =>
				el.dispatchEvent(
					Object.assign(new Event("touchmove", { bubbles: true, cancelable: true }), {
						touches: [{}],
					})
				);
			const header = pane.querySelector("header") as HTMLElement;
			expect(drag(header)).toBe(true);
			await open(300);
			await until(() => !drag(header));
			expect(drag(pane.querySelector("p") as HTMLElement)).toBe(true);
			visual.keyboard(0);
			await until(() => drag(header));
		});

		it("makes iOS wait for the end of the touch: a passive listener runs after iOS focused the field", async () => {
			system(true);
			document.body.innerHTML = '<div id="pane"></div>';
			const listen = spyOn(document.getElementById("pane") as HTMLElement, "addEventListener");
			attach("pane");
			await arrives();
			const end = listen.mock.calls.find(([type]) => type === "touchend");
			expect(end?.[2]).toMatchObject({ passive: false });
		});

		it("a focus it did not give itself hides the field while iOS decides whether to move the page", async () => {
			system(true);
			expect((await tap()).field.style.opacity).toBe("");
			const { field } = await tap(60);
			field.focus();
			expect(field.style.opacity).toBe("0");
			await until(() => field.style.opacity === "");
		});

		it("shows the next field when focus moves with the keyboard open", async () => {
			system(true);
			const { field } = await tap(60);
			await open(300);
			const show = spyOn(field, "scrollIntoView").mockReturnValue(undefined);
			field.focus();
			expect(show).toHaveBeenCalledWith({ block: "nearest" });
			expect(field.style.opacity).toBe("");
		});

		// iOS tells the new height when the keyboard has left: the pane stood short over a blank band until then (#2868).
		it("gives the screen back as soon as no field has the focus, not when focus moves to another one", async () => {
			system(true);
			document.body.innerHTML =
				'<div id="pane"><input id="a" /><input id="b" /></div><nav data-ca-keyboard></nav>';
			attach("pane");
			await arrives();
			const frame = () => new Promise(requestAnimationFrame);
			const height = () => document.documentElement.style.getPropertyValue("--ca-app-h");
			const [a, b] = [...document.querySelectorAll("input")];
			a?.focus();
			await open(300);
			await arrives();
			b?.focus();
			await frame();
			await frame();
			expect(height()).toBe("500px");
			b?.blur();
			await frame();
			await frame();
			expect(height()).toBe("800px");
			expect(document.documentElement.style.getPropertyValue("--ca-kb-inset")).toBe("0px");
			expect(document.querySelector("[data-ca-keyboard]")).toBeNull();
			// Tapped before the keyboard has left: it stays open, and the browser tells nothing new.
			a?.focus();
			expect(height()).toBe("500px");
		});

		it("lets iOS bring the field up on a phone on its side, but not over a modal pane (#2872)", async () => {
			system(true);
			const height = spyOn(window, "innerHeight", "get" as never).mockReturnValue(340 as never);
			expect((await tap()).focus).not.toHaveBeenCalled();
			document.body.innerHTML = '<dialog id="modal"><textarea></textarea></dialog>';
			const pane = attach("modal");
			// happy-dom has no `:modal`.
			spyOn(pane, "matches").mockReturnValue(true);
			await arrives();
			const field = document.querySelector("textarea") as HTMLTextAreaElement;
			const focus = spyOn(field, "focus");
			touch(field, "touchstart", 10);
			touch(field, "touchend", 10);
			expect(focus).toHaveBeenCalledWith({ preventScroll: true });
			height.mockRestore();
		});

		it("leaves a drag that ends on it, and every other system, alone", async () => {
			system(true);
			expect((await tap(60)).focus).not.toHaveBeenCalled();
			system(false);
			expect((await tap()).focus).not.toHaveBeenCalled();
		});
	});
});
