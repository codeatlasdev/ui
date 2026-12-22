import { describe, expect, it, mock } from "bun:test";
import {
	byRole,
	checkA11y,
	click,
	render,
} from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import StoryRail from "./StoryRail.svelte";

const items = [
	{ id: "new", name: "Add yours", ring: "dashed" as const, href: "/stories/new" },
	{ id: 1, name: "Ana", tone: "warning" as const, badge: "Live" },
	{ id: 2, name: "Bia", tone: "danger" as const },
];

describe("StoryRail items (#2392)", () => {
	it("an item with href is a real link, the rest stay buttons", async () => {
		const onselect = mock();
		const { container } = render(StoryRail, { items, onselect });
		const add = byRole(container, "link", { name: "Add yours" });
		expect(add.getAttribute("href")).toBe("/stories/new");
		// An invitation has no stories: nothing about them is read.
		expect(add.textContent?.replace(/\s+/g, " ").trim()).toBe("Add yours");
		expect(add.getAttribute("data-ring")).toBe("dashed");
		await click(byRole(container, "button", { name: /Ana/ }));
		expect(onselect).toHaveBeenCalledWith(items[1], 1);
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("says what the badge or the tone means in the name", () => {
		const { container } = render(StoryRail, { items });
		expect(byRole(container, "button", { name: /Ana Live new story/ })).toBeTruthy();
		expect(byRole(container, "button", { name: /Bia Alert new story/ })).toBeTruthy();
	});
});
