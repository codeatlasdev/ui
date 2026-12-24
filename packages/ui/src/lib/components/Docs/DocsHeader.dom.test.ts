import { afterEach, describe, expect, it } from "bun:test";
import { House } from "@lucide/svelte";
import { createRawSnippet } from "svelte";
import {
	checkA11y,
	click,
	fill,
	press,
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

const coarse = (real: typeof window.matchMedia) => (q: string) =>
	q === "(pointer: coarse)" ? ({ matches: true } as MediaQueryList) : real(q);

describe("DocsHeader search, after it closes or picks", () => {
	const realMatchMedia = window.matchMedia;
	afterEach(() => {
		window.matchMedia = realMatchMedia;
		sessionStorage.clear();
		history.replaceState(null, "", "/");
	});

	for (const [how, press] of [
		["a tap", true],
		["a key", false],
	] as const) {
		it(`gives focus back to the button on touch, opened by ${how}`, async () => {
			window.matchMedia = coarse(realMatchMedia);
			header();
			const button = document.querySelector<HTMLElement>(".ca-docs-search-icon");
			if (!button) throw new Error("no search button");
			if (press) button.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
			else button.focus();
			await click(button);
			await until(() => document.querySelector("dialog[open]") !== null);
			await click(document.querySelector(".ca-docs-search__cancel") as HTMLElement);
			await until(() => document.querySelector("dialog[open]") === null);
			expect(document.activeElement).toBe(button);
		});
	}

	const target = () => {
		const main = document.createElement("main");
		main.id = "main";
		main.innerHTML = '<h2 id="dark">Dark</h2>';
		document.body.append(main);
		return main;
	};

	it("focuses the section picked, once the app has navigated to it", async () => {
		const main = target();
		const { getAllByRole } = render(DocsHeader, {
			sections,
			pathname: "/",
			searchIndex: [
				{
					href: "/docs/",
					title: "Colors",
					section: "Guide",
					description: "",
					headings: [{ id: "dark", text: "Dark" }],
					text: "",
				},
			],
			onnavigate: (href: string) => setTimeout(() => history.pushState(null, "", href), 30),
			brand: createRawSnippet(() => ({ render: () => "<span>Acme</span>" })),
		});
		await click(getAllByRole("button", { name: /search/i })[0] as HTMLElement);
		const input = await until(() => document.querySelector<HTMLInputElement>('[role="combobox"]'));
		await fill(input, "dark");
		await press(input, "ArrowDown");
		await press(input, "Enter");
		await until(() => document.activeElement?.id === "dark");
		expect(location.hash).toBe("#dark");
		main.remove();
	});

	it("focuses the main content of the page a pick loaded", async () => {
		const main = target();
		history.replaceState(null, "", "/docs/");
		sessionStorage.setItem("ca-docs-search", "/docs/");
		header();
		await until(() => document.activeElement === main);
		expect(document.activeElement).toBe(main);
		main.remove();
	});
});
