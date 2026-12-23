import { describe, expect, it } from "bun:test";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Spinner from "./Spinner.svelte";

const draw = (size?: unknown) => {
	const svg = render(Spinner, { size } as never).container.querySelector("svg") as SVGSVGElement;
	return [svg.style.getPropertyValue("--spinner-size"), svg.getAttribute("data-size")];
};

// The sizes of the names, and the default for another word, are CSS (`[data-size]`, a registered `--spinner-size`):
// measured in a browser.
describe("Spinner size (#2688)", () => {
	it("a number is pixels, a length passes as it is", () => {
		expect([20, "1.5em", "var(--ca-space-5)"].map((s) => draw(s)[0])).toEqual([
			"20px",
			"1.5em",
			"var(--ca-space-5)",
		]);
	});

	it("a name reaches the CSS that knows its size", () => {
		expect(["sm", undefined, "lg"].map((s) => draw(s)[1])).toEqual(["sm", "md", "lg"]);
	});
});
