import { afterEach, describe, expect, it } from "bun:test";
import { fileSheet } from "../../../tests/_helpers/css.ts";

// A CSS anchored layer (picker, tooltip) touched the edge of a phone: only the floating-ui path kept a margin.
describe("an anchored layer near the edge", () => {
	afterEach(() => document.documentElement.removeAttribute("style"));

	it.each([
		["start", ["", "8px"]],
		["end", ["8px", ""]],
		["center", ["8px", "8px"]],
	] as const)("aligned %s keeps its free sides off it", (align, margins) => {
		const sheet = fileSheet(new URL("../components/Popover/floating-layer.css", import.meta.url));
		document.documentElement.style.setProperty("--ca-space-2", "8px");
		const layer = document.body.appendChild(document.createElement("div"));
		layer.className = "ca-floating";
		Object.assign(layer.dataset, { side: "bottom", align });
		const style = getComputedStyle(layer);
		expect([style.marginLeft, style.marginRight].map((m) => (m === "0px" ? "" : m))).toEqual([
			...margins,
		]);
		sheet.remove();
	});
});
