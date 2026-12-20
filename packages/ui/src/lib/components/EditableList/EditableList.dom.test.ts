import { describe, expect, it, mock } from "bun:test";
import {
	byRole,
	checkA11y,
	click,
	fill,
	queryByRole,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Harness from "./EditableList.test.svelte";

const names = (root: ParentNode) =>
	[...root.querySelectorAll(".ca-editable-list__name")].map((n) => n.textContent);

describe("EditableList onedit (#1827)", () => {
	it("the name calls onedit with the item and opens no panel", async () => {
		const onedit = mock();
		const { container } = render(Harness, { mode: "edit", onedit });
		await click(container.querySelector("button.ca-editable-list__name") as HTMLElement);
		expect(onedit).toHaveBeenCalledWith({ id: "a", name: "Lead" });
		expect(queryByRole(document.body, "dialog")).toBeNull();
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});

describe("EditableList draft (#1827)", () => {
	it("Add opens a draft in the panel; the list gets it only on Save", async () => {
		const oncreate = mock();
		const { container } = render(Harness, { mode: "draft", oncreate });
		await click(byRole(container, "button", { name: "Add stage" }));
		const dialog = await until(() => queryByRole(document.body, "dialog", { name: "Add stage" }));
		await fill(byRole(dialog, "textbox", { name: "Name" }) as HTMLInputElement, "Proposal");
		expect(names(container)).toEqual(["Lead", "Won"]);
		await click(byRole(dialog, "button", { name: "Save" }));
		await until(() => oncreate.mock.calls.length === 1 || undefined);
		expect(oncreate.mock.calls[0]).toEqual([{ id: "new", name: "Proposal" }, undefined]);
		await until(() => names(container).length === 3 || undefined);
		expect(names(container)).toEqual(["Lead", "Won", "Proposal"]);
		await until(() => !queryByRole(document.body, "dialog", { name: "Add stage" }) || undefined);
	});

	it("Cancel drops the draft; a refused save keeps it open with an error", async () => {
		const refuse = mock(() => false);
		const { container } = render(Harness, { mode: "draft", oncreate: refuse });
		await click(byRole(container, "button", { name: "Add stage" }));
		let dialog = await until(() => queryByRole(document.body, "dialog", { name: "Add stage" }));
		await click(byRole(dialog, "button", { name: "Cancel" }));
		await until(() => !queryByRole(document.body, "dialog", { name: "Add stage" }) || undefined);
		expect(refuse).not.toHaveBeenCalled();

		await click(byRole(container, "button", { name: "Add stage" }));
		dialog = await until(() => queryByRole(document.body, "dialog", { name: "Add stage" }));
		expect(byRole(dialog, "textbox", { name: "Name" }).getAttribute("value") ?? "").toBe("");
		await click(byRole(dialog, "button", { name: "Save" }));
		const alert = await until(() => queryByRole(dialog, "alert"));
		expect(alert.textContent).toBe("Could not save. Try again.");
		expect(names(container)).toEqual(["Lead", "Won"]);
		expect(await checkA11y(document.body)).toHaveNoViolations();
	});
});
