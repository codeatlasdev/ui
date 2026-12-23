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
});
