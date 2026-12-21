import { describe, expect, it } from "bun:test";
import { createRawSnippet } from "svelte";
import { stubPopoverApi } from "../../../tests/_helpers/dom-layer/popover.ts";
import { render } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import EditableList from "./EditableList/EditableList.test.svelte";
import Kanban from "./Kanban/Kanban.svelte";
import PropertyRow from "./PropertyList/PropertyRow.test.svelte";
import Stepper from "./Stepper/Stepper.svelte";

stubPopoverApi();

// #2137: tooling names an element by its first class (`auditLayout` labels, the fixed-bar dev warning). A button on
// the bare reset must still start with its own part, never with the internal `ca-x-bare-button`.
const firstClasses = (root: Element) =>
	[...root.querySelectorAll(".ca-x-bare-button")].map((e) => e.classList[0]);

describe("bare buttons start with their part (#2137)", () => {
	it("Kanban, Stepper, PropertyRow and EditableList", () => {
		const card = createRawSnippet((c: () => unknown) => ({
			render: () => `<span>${(c() as { name: string }).name}</span>`,
		}));
		const roots = [
			render(Kanban, {
				columns: [{ id: "new", label: "New", items: [{ id: "a", name: "Acme" }] }],
				getId: (c: unknown) => (c as { id: string }).id,
				label: "Leads",
				card,
				compact: true,
				onadd: () => {},
			}).container,
			render(Stepper, {
				steps: [{ label: "Plan" }, { label: "Review" }],
				current: 1,
				orientation: "compact",
			}).container,
			render(PropertyRow).container,
			render(EditableList, { mode: "edit", onedit: () => {} }).container,
		];
		const first = roots.flatMap(firstClasses);
		expect(first.length).toBeGreaterThan(4);
		expect(first.filter((c) => c === "ca-x-bare-button")).toEqual([]);
	});
});
