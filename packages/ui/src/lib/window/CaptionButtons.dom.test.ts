import { describe, expect, it, mock } from "bun:test";
import {
	byRole,
	checkA11y,
	render,
	until,
} from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import Harness from "./CaptionButtons.test.svelte";

describe("CaptionButtons and the Windows 11 snap layout (#1802)", () => {
	it("draws the maximize state the native window reports", async () => {
		const { container, rerender } = render(Harness, { state: "hover" });
		const max = byRole(container, "button", { name: "Maximize" });
		expect(max.dataset.state).toBe("hover");
		await rerender({ state: "press" });
		expect(max.dataset.state).toBe("press");
		await rerender({ state: "rest" });
		expect(max.hasAttribute("data-state")).toBe(false);
		expect(byRole(container, "button", { name: "Close" }).hasAttribute("data-state")).toBe(false);
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("reports the maximize button's rect, and null when it unmounts", async () => {
		const onmaximizerect = mock();
		const { unmount } = render(Harness, { onmaximizerect });
		const rect = await until(() => onmaximizerect.mock.calls.at(-1)?.[0]);
		expect(["x", "y", "width", "height"].every((k) => typeof rect[k] === "number")).toBe(true);
		unmount();
		expect(onmaximizerect.mock.calls.at(-1)?.[0]).toBeNull();
	});
});
