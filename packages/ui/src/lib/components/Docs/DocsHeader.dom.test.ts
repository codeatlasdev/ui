import { afterEach, describe, expect, it } from "bun:test";
import { House } from "@lucide/svelte";
import { createRawSnippet } from "svelte";
import {
	checkA11y,
	click,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import DocsHeader from "./DocsHeader.svelte";

const sections = [
	{ id: "docs", label: "Docs", href: "/docs/", icon: House, description: "Guides and every prop" },
	{ id: "gallery", label: "Gallery", href: "/gallery/" },
];
const header = (groups?: { label: string; items: { href: string; title: string }[] }[]) =>
	render(DocsHeader, {
		sections,
		active: "docs",
		groups,
		pathname: "/docs/",
		searchIndex: [],
		onnavigate: () => {},
		brand: createRawSnippet(() => ({ render: () => "<span>Acme</span>" })),
	});
const open = async (groups?: Parameters<typeof header>[0]) => {
	const view = header(groups);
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

describe("DocsHeader on a phone (#2779)", () => {
	const realMatchMedia = window.matchMedia;
	const realScroll = Element.prototype.scrollIntoView;
	afterEach(() => {
		window.matchMedia = realMatchMedia;
		Element.prototype.scrollIntoView = realScroll;
	});

	it("puts the cursor in the field when the search opens", async () => {
		window.matchMedia = (q: string) =>
			q === "(pointer: coarse)" ? ({ matches: true } as MediaQueryList) : realMatchMedia(q);
		const { getAllByRole } = header();
		await click(getAllByRole("button", { name: /search/i })[0] as HTMLElement);
		await until(() => document.querySelector("dialog[open]") !== null);
		expect(document.activeElement?.getAttribute("type")).toBe("search");
	});

	it("opens the menu at the current page, once there is a menu to scroll", async () => {
		const shown: { href: string | null; open: boolean }[] = [];
		Element.prototype.scrollIntoView = function (this: Element) {
			shown.push({
				href: this.getAttribute("href"),
				open: this.closest("dialog")?.open === true,
			});
		};
		await open([
			{
				label: "Start",
				items: [
					{ href: "/docs/first/", title: "First" },
					{ href: "/docs/", title: "Intro" },
				],
			},
		]);
		await until(() => shown.length > 0);
		expect(shown).toEqual([{ href: "/docs/", open: true }]);
	});
});
