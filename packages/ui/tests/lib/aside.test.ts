import { describe, expect, it } from "bun:test";
import { asideTop } from "../../src/lib/utils/aside.ts";

// The bound is `calc(var(--ca-vh) - var(--ca-aside-top) - …)`: a unitless 0 there makes the whole calc
// invalid and the aside unbounded, and `stickyOffset="0"` is the documented value inside a page's scroller.
describe("asideTop", () => {
	it("gives a unitless zero a unit, so the screen bound stays valid", () => {
		expect(["0", "0.0", " 0 "].map(asideTop)).toEqual(["0px", "0px", "0px"]);
	});

	it("keeps any other length and leaves no offset unset", () => {
		expect([asideTop("56px"), asideTop("var(--bar-h)"), asideTop(undefined)]).toEqual([
			"56px",
			"var(--bar-h)",
			undefined,
		]);
	});
});
