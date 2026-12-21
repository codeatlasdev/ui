import { afterEach, describe, expect, it } from "bun:test";
import { trappedBy } from "./bar-trap.ts";

// #1846: a fixed bar inside an ancestor that makes a stacking context. A `BottomNav` in a `<main>` with a
// `transform` (or `filter`, `contain: paint`) has its z-index counted inside that `<main>` only, so a fixed band
// outside paints over its labels.
afterEach(() => document.body.replaceChildren());

const bar = (style: string) => {
	document.body.innerHTML = `<div id="app"><main id="m" style="${style}"><section><nav id="bar" style="position:fixed">Home</nav></section></main></div>`;
	return document.getElementById("bar") as HTMLElement;
};

describe("trappedBy (#1846)", () => {
	it("names the ancestor and the property that trap a fixed bar", () => {
		for (const [style, property] of [
			["transform: translateX(0)", "transform"],
			["filter: blur(1px)", "filter"],
			["contain: paint", "contain"],
		])
			expect(trappedBy(bar(style))).toEqual({
				ancestor: document.getElementById("m") as Element,
				property,
			});
	});

	it("passes a bar whose ancestors only lay it out", () => {
		expect(trappedBy(bar("display: flex; padding: 8px; contain: style"))).toBeNull();
	});
});
