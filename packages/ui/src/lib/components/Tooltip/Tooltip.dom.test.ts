import { describe, expect, it } from "bun:test";
import { flushSync, tick } from "svelte";
import { stubPopoverApi } from "../../../../tests/_helpers/dom-layer/popover.ts";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Harness from "./TooltipModal.test.svelte";

stubPopoverApi();

describe("Tooltip trigger that opens a modal (#2849)", () => {
	for (const layer of ["dialog", "sheet"] as const) {
		it(`keeps the ${layer} open when the trigger has the focus`, async () => {
			render(Harness, { layer });
			const button = [...document.querySelectorAll("button")].find(
				(b) => b.textContent === "Edit"
			)!;
			// Tab: the tooltip shows at once. Enter and Space then click the button.
			button.focus();
			flushSync();
			button.click();
			flushSync();
			await tick();
			flushSync();
			expect(document.querySelector("dialog")?.open).toBe(true);
			expect(document.querySelector("[role=tooltip][data-state=open]")).toBeNull();
		});
	}

	it("Cmd+K opens the palette with the tooltip showing", async () => {
		render(Harness, { layer: "palette" });
		const button = [...document.querySelectorAll("button")].find((b) => b.textContent === "Edit")!;
		button.focus();
		flushSync();
		button.dispatchEvent(
			new KeyboardEvent("keydown", { key: "k", metaKey: true, bubbles: true, cancelable: true })
		);
		flushSync();
		await tick();
		flushSync();
		expect(document.querySelector("dialog")?.open).toBe(true);
	});
});
