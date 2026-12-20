import { describe, expect, it } from "bun:test";
import { createRawSnippet } from "svelte";
import {
	byRole,
	checkA11y,
	click,
	render,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Collapsible from "./Collapsible.svelte";

// #1839: a flush section header for tasks or files (not only label/value rows) needs a count and an action.
const actions = createRawSnippet(() => ({
	render: () => `<button type="button">Add task</button>`,
}));
const children = createRawSnippet(() => ({ render: () => `<p>Call Acme</p>` }));
const section = (props: Record<string, unknown> = {}) =>
	render(Collapsible, { title: "Tasks", variant: "flush", children, ...props });

describe("Collapsible count and actions (#1839)", () => {
	it("shows the count and the actions beside the trigger, never inside it", async () => {
		const { container } = section({ count: 3, actions, density: "compact" });
		const trigger = byRole(container, "button", { name: "Tasks", exact: true });
		const add = byRole(container, "button", { name: "Add task" });
		expect(trigger.contains(add)).toBe(false);
		expect(container.querySelector(".ca-collapsible__count")?.textContent).toBe("3");
		expect(container.querySelector(".ca-collapsible")?.getAttribute("data-density")).toBe(
			"compact"
		);
		expect(await checkA11y(container)).toHaveNoViolations();
		await click(trigger);
		expect(trigger.getAttribute("aria-expanded")).toBe("true");
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("an action does not toggle the section", async () => {
		const { container } = section({ actions });
		await click(byRole(container, "button", { name: "Add task" }));
		expect(byRole(container, "button", { name: "Tasks" }).getAttribute("aria-expanded")).toBe(
			"false"
		);
	});
});
