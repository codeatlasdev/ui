import { describe, expect, it, mock } from "bun:test";
import {
	byRole,
	checkA11y,
	click,
	render,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Harness from "./Palette.test.svelte";

describe("Palette from canvas/flow (#1835)", () => {
	it("adds the app's items by click and drags them with the app's type", async () => {
		const onadd = mock();
		const { container } = render(Harness, { onadd });
		const bar = byRole(container, "toolbar", { name: "Steps" });
		await click(byRole(bar, "button", { name: "Send email" }));
		expect(onadd).toHaveBeenCalledWith("email");
		const data = new Map<string, string>();
		const drag = new Event("dragstart", { bubbles: true }) as DragEvent;
		Object.defineProperty(drag, "dataTransfer", {
			value: { setData: (k: string, v: string) => data.set(k, v), effectAllowed: "" },
		});
		byRole(bar, "button", { name: "Wait" }).dispatchEvent(drag);
		expect(data.get("application/x-journey-step")).toBe("wait");
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("expanded is bindable", async () => {
		const { container } = render(Harness, { onadd: () => {} });
		await click(byRole(container, "button", { name: "Show block names" }));
		expect(container.querySelector("[data-testid='expanded']")?.textContent).toBe("true");
	});
});
