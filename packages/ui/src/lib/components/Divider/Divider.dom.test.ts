import { describe, expect, it } from "bun:test";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Divider from "./Divider.svelte";

describe("Divider", () => {
	it("defaults to a horizontal separator", async () => {
		const screen = render(Divider, {});
		expect(screen.getByRole("separator").getAttribute("aria-orientation")).toBe("horizontal");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("vertical orientation is exposed and passes axe", async () => {
		const screen = render(Divider, { orientation: "vertical" });
		expect(screen.getByRole("separator").getAttribute("aria-orientation")).toBe("vertical");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("merges a custom class", () => {
		const screen = render(Divider, { class: "custom" });
		expect(screen.getByRole("separator").classList.contains("custom")).toBe(true);
	});
});
