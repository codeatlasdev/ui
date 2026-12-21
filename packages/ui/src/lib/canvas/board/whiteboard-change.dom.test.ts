import { describe, expect, it } from "bun:test";
import { press, render, until } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Harness from "./WhiteboardChange.test.svelte";

describe("Whiteboard onchange (#2066)", () => {
	it("passes on the change the canvas reports", async () => {
		const { container } = render(Harness);
		const node = await until(() =>
			container.querySelector<HTMLElement>("[data-ca-canvas-node='n']")
		);
		await press(node, "ArrowRight", { altKey: true });
		expect(container.querySelector("[data-testid='kinds']")?.textContent).toBe("move");
	});
});
