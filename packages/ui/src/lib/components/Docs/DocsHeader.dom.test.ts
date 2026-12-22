import { describe, expect, it } from "bun:test";
import { House } from "@lucide/svelte";
import { createRawSnippet } from "svelte";
import { checkA11y, click, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import DocsHeader from "./DocsHeader.svelte";

const sections = [
	{ id: "docs", label: "Docs", href: "/docs/", icon: House, description: "Guides and every prop" },
	{ id: "gallery", label: "Gallery", href: "/gallery/" },
];
const open = async (groups?: { label: string; items: { href: string; title: string }[] }[]) => {
	const view = render(DocsHeader, {
		sections,
		active: "docs",
		groups,
		pathname: "/docs/",
		searchIndex: [],
		onnavigate: () => {},
		brand: createRawSnippet(() => ({ render: () => "<span>Acme</span>" })),
	});
	await click(view.getByRole("button", { name: "Open navigation" }));
	const menu = document.querySelector<HTMLElement>("dialog[open]");
	if (!menu) throw new Error("the menu did not open");
	return { ...view, menu };
};

describe("the phone menu of DocsHeader (#2305)", () => {
	it("says what is in each section, with its icon, when the page has no tree", async () => {
		const { menu } = await open();
		const [docs, gallery] = menu.querySelectorAll("nav a");
		expect(docs?.textContent).toContain("Guides and every prop");
		expect(docs?.querySelector("svg")).not.toBeNull();
		expect(docs?.getAttribute("aria-current")).toBe("page");
		expect(gallery?.textContent?.trim()).toBe("Gallery");
		expect(await checkA11y(menu)).toHaveNoViolations();
	});

	it("keeps to the labels over a tree, which is what the menu is for there", async () => {
		const { menu } = await open([{ label: "Start", items: [{ href: "/docs/", title: "Intro" }] }]);
		expect(menu.textContent).toContain("Intro");
		expect(menu.textContent).not.toContain("Guides and every prop");
		expect(await checkA11y(menu)).toHaveNoViolations();
	});
});
