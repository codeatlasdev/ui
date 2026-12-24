import { describe, expect, it, spyOn } from "bun:test";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import CopyButton from "./CopyButton.svelte";

describe("CopyButton (#2311)", () => {
	it("as an icon does not warn the app about a variant the app never wrote", async () => {
		const warn = spyOn(console, "warn").mockImplementation(() => {});
		const { container, getByRole } = render(CopyButton, { value: "acme", label: "" });
		expect(getByRole("button", { name: "Copy" })).toBeTruthy();
		expect(warn.mock.calls.flat().join("\n")).not.toContain("deprecated");
		warn.mockRestore();
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("follows the look of the theme, like Button, unless it is given a tone (#2775)", () => {
		const { getByRole } = render(CopyButton, { value: "acme", label: "Copy id" });
		// The class pins the brand colour over the look.
		expect(getByRole("button").className).not.toContain("ca-btn--brand");
		const own = render(CopyButton, { value: "acme", label: "Copy key", tone: "brand" });
		expect(own.getByRole("button", { name: "Copy key" }).className).toContain("ca-btn--brand");
	});
});
