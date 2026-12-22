import { describe, expect, it } from "bun:test";
import { gotoOptions } from "../../src/lib/kit/goto-options";

// #2188: Kit 3's dev server throws on a key of Kit 2, so every screen on `kitUrl` stopped navigating there.
describe("gotoOptions", () => {
	it("speaks Kit 3 to Kit 3", () => {
		expect(gotoOptions({ replace: true, stay: true }, "3.6.0") as object).toEqual({
			replace: true,
			reset: false,
		});
		expect(gotoOptions({}, "3.0.1") as object).toEqual({ replace: false, reset: true });
	});

	it("speaks Kit 2 to Kit 2", () => {
		expect(gotoOptions({ replace: true, stay: true }, "2.70.0") as object).toEqual({
			replaceState: true,
			keepFocus: true,
			noScroll: true,
		});
	});
});
