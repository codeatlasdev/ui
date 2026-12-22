import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { until } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import { viewport } from "../stores/viewport.svelte.ts";
import { keyboardAware } from "./keyboard-aware.svelte.ts";

/** A visual viewport the test opens a keyboard in: 800px tall, less the keyboard. */
class Visual extends EventTarget {
	height = 800;
	offsetTop = 0;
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
});
