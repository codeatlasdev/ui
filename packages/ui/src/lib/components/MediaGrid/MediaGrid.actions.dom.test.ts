import { describe, expect, it } from "bun:test";
import { createRawSnippet, flushSync } from "svelte";
import {
	checkA11y,
	click,
	queryByRole,
	render,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import MediaGrid from "./MediaGrid.svelte";

const items = [{ src: "/a.jpg", alt: "Roof", caption: "North side", meta: "Ana, 09:12" }];
const actions = createRawSnippet((item: () => { alt?: string }) => ({
	render: () => `<button type="button">Remove ${item().alt}</button>`,
}));

describe("MediaGrid actions and caption (#2522)", () => {
	it("shows caption and meta under the tile and an action that opens nothing", async () => {
		const { container, getByRole } = render(MediaGrid, { items, caption: "below", actions });
		expect(container.textContent).toContain("North side");
		expect(container.textContent).toContain("Ana, 09:12");
		const remove = getByRole("button", { name: "Remove Roof" });
		expect(remove.closest(".ca-media-grid__tile")).toBeNull();
		await click(remove);
		flushSync();
		expect(queryByRole(document.body, "dialog")).toBeNull();
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("draws tiles alone by default", async () => {
		const { container } = render(MediaGrid, { items });
		expect(container.querySelector(".ca-media-grid__cell")).toBeNull();
		expect(container.textContent).not.toContain("North side");
	});
});
