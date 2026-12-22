import { describe, expect, it } from "bun:test";
import { createRawSnippet } from "svelte";
import {
	byRole,
	checkA11y,
	click,
	render,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import CornerAssistant from "./CornerAssistant.svelte";

const character = createRawSnippet(() => ({ render: () => `<svg viewBox="0 0 40 40"></svg>` }));

// #2319: the character opens something, so it is a named button.
describe("CornerAssistant onactivate (#2319)", () => {
	it("is a focusable button with the label, activated by click", async () => {
		let opened = 0;
		const { container } = render(CornerAssistant, {
			character,
			label: "Open the helper",
			onactivate: () => opened++,
		} as never);
		const button = byRole(container, "button", { name: "Open the helper", exact: true });
		// A native button: Tab reaches it, Enter and Space click it.
		expect(button.tagName).toBe("BUTTON");
		expect(button.getAttribute("type")).toBe("button");
		expect(button.tabIndex).toBe(0);
		expect(button.closest('[aria-hidden="true"]')).toBeNull();
		await click(button);
		expect(opened).toBe(1);
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("has a name without label, and stays hidden decoration without onactivate", () => {
		const named = render(CornerAssistant, { character, onactivate: () => {} } as never).container;
		expect(byRole(named, "button").getAttribute("aria-label")).toBe("Open assistant");
		const plain = render(CornerAssistant, { character } as never).container;
		const wrapper = plain.querySelector(".ca-corner__character") as HTMLElement;
		expect([wrapper.tagName, wrapper.getAttribute("aria-hidden")]).toEqual(["DIV", "true"]);
		expect(plain.querySelector("button")).toBeNull();
	});
});
