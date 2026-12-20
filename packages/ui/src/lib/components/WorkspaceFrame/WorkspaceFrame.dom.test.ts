import { describe, expect, it, mock } from "bun:test";
import {
	byRole,
	checkA11y,
	press,
	render,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Harness from "./WorkspaceFrame.test.svelte";

describe("WorkspaceFrame Escape with onexit", () => {
	it("leaves from the surface and from a checkbox", async () => {
		const onexit = mock();
		const { container } = render(Harness, { onexit });
		await press(byRole(container, "button", { name: "Shape" }), "Escape");
		await press(byRole(container, "checkbox", { name: "Locked" }), "Escape");
		expect(onexit).toHaveBeenCalledTimes(2);
		expect(await checkA11y(container)).toHaveNoViolations();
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
