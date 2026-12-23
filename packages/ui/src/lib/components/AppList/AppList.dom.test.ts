import { describe, expect, it } from "bun:test";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import AppList from "./AppList.svelte";

const list = (n: number, perPage: number) =>
	render(AppList, {
		title: "Orders",
		data: Array.from({ length: n }, (_, id) => ({ id, name: `Order ${id}` })),
		perPage,
	}).container;

describe("AppList footer (#2237)", () => {
	it("draws the pager only when there is a second page", async () => {
		const one = list(8, 20);
		expect(one.querySelector(".ca-pagination")).toBeNull();
		expect(one.querySelector(".ca-page-info")?.textContent).toContain("8");
		expect(await checkA11y(one)).toHaveNoViolations();
		expect(list(21, 20).querySelectorAll(".ca-pagination__page")).toHaveLength(2);
	});
});

// axe takes a placeholder for a name, so `checkA11y` does not see this: it goes as soon as a person types.
describe("AppList search (#2751)", () => {
	const field = (over = {}) =>
		render(AppList, { data: [{ id: 1, name: "Ana" }], ...over } as never).container.querySelector(
			".ca-search-field input"
		) as HTMLInputElement;

	it("has a label of its own, the app's text when it gives one", () => {
		expect(field().labels?.[0]?.textContent?.trim()).toBe("Search");
		expect(field({ searchPlaceholder: "Search customers" }).labels?.[0]?.textContent?.trim()).toBe(
			"Search customers"
		);
	});
});
