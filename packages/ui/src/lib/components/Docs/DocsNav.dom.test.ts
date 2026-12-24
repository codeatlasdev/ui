import { afterEach, describe, expect, it } from "bun:test";
import { checkA11y, render, until } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import DocsNav from "./DocsNav.svelte";

const groups = [
	{ label: "Guides", items: [{ href: "/a/", title: "A" }] },
	{ label: "Inputs", items: [{ href: "/b/", title: "B" }] },
];

describe("DocsNav collapsible (#2801)", () => {
	afterEach(() => sessionStorage.clear());

	it("opens only the group of the current page, with native disclosures", async () => {
		const { container } = render(DocsNav, { groups, pathname: "/b/", collapsible: true });
		const folds = [...container.querySelectorAll("details")];
		expect(folds.map((d) => [d.querySelector("summary")?.textContent?.trim(), d.open])).toEqual([
			["Guides", false],
			["Inputs", true],
		]);
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("folds nothing unless asked", () => {
		const { container } = render(DocsNav, { groups, pathname: "/b/" });
		expect(container.querySelector("details")).toBeNull();
		expect(container.querySelectorAll("a")).toHaveLength(2);
	});
});

describe("DocsNav across pages", () => {
	afterEach(() => sessionStorage.clear());
	const three = [...groups, { label: "Data", items: [{ href: "/c/", title: "C" }] }];
	const folds = (container: Element) => [...container.querySelectorAll("details")];
	const load = (pathname: string) =>
		render(DocsNav, { groups: three, pathname, collapsible: true });

	it("keeps a group opened by hand, and the one it came from, open on the next page", async () => {
		const first = load("/b/");
		(folds(first.container)[0] as HTMLDetailsElement).open = true;
		folds(first.container)[0]?.dispatchEvent(new Event("toggle"));
		await until(() => sessionStorage.length || null);
		first.unmount();
		expect(folds(load("/a/").container).map((d) => d.open)).toEqual([true, true, false]);
	});

	it("keeps a group closed by hand closed on the next page", async () => {
		const first = load("/b/");
		await until(() => sessionStorage.length || null);
		(folds(first.container)[1] as HTMLDetailsElement).open = false;
		folds(first.container)[1]?.dispatchEvent(new Event("toggle"));
		first.unmount();
		expect(folds(load("/a/").container).map((d) => d.open)).toEqual([true, false, false]);
	});

	// A client-side app keeps the hidden desktop sidebar mounted while the phone menu is used.
	it("does not let another nav on the page undo a choice on navigation", async () => {
		const sidebar = load("/b/");
		await until(() => sessionStorage.length || null);
		const menu = load("/b/");
		(folds(menu.container)[0] as HTMLDetailsElement).open = true;
		folds(menu.container)[0]?.dispatchEvent(new Event("toggle"));
		await sidebar.rerender({ pathname: "/c/" });
		expect(folds(load("/c/").container).map((d) => d.open)).toEqual([true, true, true]);
	});
});
