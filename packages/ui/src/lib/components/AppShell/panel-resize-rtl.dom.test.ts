import { describe, expect, it, mock } from "bun:test";
import { press, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import PanelResizeHandle from "./PanelResizeHandle.svelte";

describe("PanelResizeHandle right to left (#2606)", () => {
	it("widens with the arrow that points away from the rail", async () => {
		const onResize = mock();
		const { container } = render(PanelResizeHandle, { width: 240, onResize });
		container.setAttribute("dir", "rtl");
		await press(container.querySelector<HTMLElement>('[role="separator"]')!, "ArrowLeft");
		expect(onResize).toHaveBeenLastCalledWith(248);
	});
});
