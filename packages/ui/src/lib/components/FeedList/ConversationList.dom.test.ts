import { describe, expect, it, mock } from "bun:test";
import {
	allByRole,
	byRole,
	checkA11y,
	click,
	press,
	render,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Harness from "./ConversationList.test.svelte";

describe("ConversationItem in a selectable FeedList (#2222)", () => {
	it("draws the row and leaves the control to the option", async () => {
		const onselect = mock();
		const { container } = render(Harness, { onselect });
		const box = byRole(container, "listbox", { name: "Conversations" });
		expect(box.querySelectorAll("button, a, [tabindex]")).toHaveLength(0);
		// One selected state per row, the option's.
		expect(box.querySelectorAll("[aria-current]")).toHaveLength(0);
		expect(await checkA11y(container)).toHaveNoViolations();
		await click(byRole(box, "option", { name: /Ana Reis/ }));
		expect(onselect).toHaveBeenCalledWith("c1");
	});

	it("typeahead reads the name, not the initials of the avatar before it", async () => {
		const { container } = render(Harness);
		const box = byRole(container, "listbox", { name: "Conversations" });
		box.focus();
		await press(box, "a");
		await press(box, "n");
		const active = document.getElementById(box.getAttribute("aria-activedescendant") ?? "");
		expect(active?.textContent).toContain("Ana Reis");
	});

	it("keeps the whole name and preview readable when the row cuts them (#2281)", () => {
		const { container } = render(Harness);
		const row = container.querySelector(".ca-conversation") as HTMLElement;
		expect(row.querySelector("[title='Maria Souza']")?.textContent).toBe("Maria Souza");
		expect(row.querySelector("[title='See you']")?.textContent).toBe("See you");
	});

	it("is a button in a feed that does not select", () => {
		const { container } = render(Harness, { selectable: false });
		expect(allByRole(container, "button")).toHaveLength(3);
		expect(container.querySelectorAll("[aria-current='true']")).toHaveLength(1);
	});

	it("sizes the whole list, so a percentage fills the pane, and keeps the caller's style", () => {
		const { container } = render(Harness);
		const { style } = container.querySelector(".ca-feed-list") as HTMLElement;
		expect(style.getPropertyValue("--ca-feed-list-h").trim()).toBe("100%");
		expect(style.color).toBe("red");
	});
});
