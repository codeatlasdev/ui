import { describe, expect, it, mock } from "bun:test";
import {
	byRole,
	checkA11y,
	click,
	press,
	render,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Harness from "./WorkspaceFrame.test.svelte";

describe("WorkspaceFrame Escape with onexit", () => {
	it("steps back: the side panel first, the workspace next (#2234)", async () => {
		const onexit = mock();
		const { container } = render(Harness, { onexit });
		const locked = byRole(container, "checkbox", { name: "Locked" });
		locked.focus();
		await press(locked, "Escape");
		expect(container.querySelector("aside")).toBeNull();
		expect(onexit).not.toHaveBeenCalled();
		// The panel took the focused control with it: the next Escape still reaches the workspace.
		expect(document.activeElement).toBe(container.querySelector(".ca-wsf__surface"));
		await press(document.activeElement as HTMLElement, "Escape");
		expect(onexit).toHaveBeenCalledTimes(1);
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("closes the panel from the surface too, and leaves the focus there", async () => {
		const onexit = mock();
		const { container } = render(Harness, { onexit });
		const shape = byRole(container, "button", { name: "Shape" });
		shape.focus();
		await press(shape, "Escape");
		expect(container.querySelector("aside")).toBeNull();
		expect(document.activeElement).toBe(shape);
	});

	it("its close button leaves the focus in the workspace", async () => {
		const { container } = render(Harness, { onexit: () => {} });
		const close = container.querySelector(".ca-wsf__side-head button") as HTMLElement;
		close.focus();
		await click(close);
		expect(document.activeElement).toBe(container.querySelector(".ca-wsf__surface"));
	});

	// Escape in a field cancels the edit (a search clears itself): leaving would throw the edit away (#1836).
	it("stays while the user types in a field or editable text", async () => {
		const onexit = mock();
		const { container } = render(Harness, { onexit });
		await press(byRole(container, "textbox", { name: "Name" }), "Escape");
		await press(byRole(container, "textbox", { name: "Notes" }), "Escape");
		expect(onexit).not.toHaveBeenCalled();
	});
});
