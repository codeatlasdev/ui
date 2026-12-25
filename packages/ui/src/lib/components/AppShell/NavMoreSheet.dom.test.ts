import { afterEach, beforeEach, describe, expect, it, mock } from "bun:test";
import {
	byRole,
	checkA11y,
	fill,
	press,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { setRouter } from "../../utils/route-link.ts";
import NavMoreSheet from "./NavMoreSheet.svelte";
import type { NavMoreSheetProps } from "./types.js";

const props: NavMoreSheetProps = {
	open: true,
	title: "More",
	modules: [],
	rest: [],
	visibleCount: 0,
	activeIndex: -1,
	close: () => {},
	onPick: () => {},
	groups: [
		{ title: "Home", rows: [{ label: "Home", href: "/" }] },
		{
			title: "Sales",
			rows: [
				{ label: "Leads", href: "/leads" },
				{ label: "Deals", href: "/deals" },
			],
		},
	],
};

describe("NavMoreSheet groups (#1819)", () => {
	it("keeps the title of a group whose one row repeats it for screen readers only", async () => {
		render(NavMoreSheet, props);
		const sheet = await until(() => document.querySelector<HTMLElement>("dialog[open]"));
		const home = byRole(sheet, "heading", { name: "Home" });
		const sales = byRole(sheet, "heading", { name: "Sales" });
		expect(home.classList.contains("ca-sr-only")).toBe(true);
		expect(sales.classList.contains("ca-sr-only")).toBe(false);
		// Still the group's name: the list stays labelled.
		expect(byRole(sheet, "region", { name: "Home" })).toBeTruthy();
		expect(await checkA11y(sheet)).toHaveNoViolations();
	});
});

describe("NavMoreSheet search (#2529)", () => {
	it("filters without accents, and Escape empties the box before it closes", async () => {
		const groups = [
			{
				title: "Vendas",
				rows: [
					{ label: "Relatórios", href: "/r" },
					{ label: "Leads", href: "/l" },
				],
			},
		];
		render(NavMoreSheet, { ...props, groups, search: true });
		const sheet = await until(() => document.querySelector<HTMLElement>("dialog[open]"));
		const box = sheet.querySelector<HTMLInputElement>('input[type="search"]')!;
		await fill(box, "relatorio");
		await until(() => !sheet.textContent?.includes("Leads"));
		expect(sheet.textContent).toContain("Relatórios");
		await press(box, "Escape");
		await until(() => sheet.textContent?.includes("Leads"));
		expect(sheet.dataset.state).toBe("open");
		expect(await checkA11y(document.body)).toHaveNoViolations();
	});
});

// The sheet's <dialog> is moved to <body>, outside the app's mount target, so a row's handler runs on `document`: after a
// router that listens on <html>, as SvelteKit does. That click arrives already prevented.
describe("NavMoreSheet rows under a router outside the component (#2899)", () => {
	const html = document.documentElement;
	const routedByKit = mock();
	/** SvelteKit's link listener: takes an unmodified primary click on a link without a foreign `target`. */
	const kit = (e: MouseEvent) => {
		const a = (e.target as Element).closest<HTMLAnchorElement>("a[href]");
		if (!a || (a.target && a.target !== "_self")) return;
		if (e.defaultPrevented || e.button !== 0) return;
		if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
		e.preventDefault();
		routedByKit(a.getAttribute("href"));
	};
	/** An app that keeps every click for itself, the modified ones too. */
	const prevent = (e: Event) => e.preventDefault();
	const navigate = mock();
	beforeEach(() => {
		// On `window` it runs last: it stops happy-dom from following a link nothing took.
		window.addEventListener("click", prevent);
		setRouter({ navigate });
	});
	afterEach(() => {
		window.removeEventListener("click", prevent);
		html.removeEventListener("click", kit);
		html.removeEventListener("click", prevent);
		setRouter(null);
		navigate.mockClear();
		routedByKit.mockClear();
	});

	const groups = [
		{
			rows: [
				{ label: "Leads", href: "/leads" },
				{ label: "Status", href: "/status", external: true },
			],
		},
	];
	async function clickRow(label: string, init: MouseEventInit = {}, onNavigate?: () => void) {
		const close = mock();
		render(NavMoreSheet, { ...props, groups, close, onNavigate });
		const sheet = await until(() => document.querySelector<HTMLElement>("dialog[open]"));
		byRole(sheet, "link", { name: label }).dispatchEvent(
			new MouseEvent("click", { bubbles: true, cancelable: true, button: 0, ...init })
		);
		return close;
	}

	it.each(["onNavigate", "setRouter"])(
		"a click SvelteKit already took closes the sheet once and %s is not called",
		async (router) => {
			html.addEventListener("click", kit);
			const onNavigate = router === "onNavigate" ? mock() : undefined;
			const close = await clickRow("Leads", {}, onNavigate);
			expect(routedByKit.mock.calls).toEqual([["/leads"]]);
			expect(close).toHaveBeenCalledTimes(1);
			expect(navigate).not.toHaveBeenCalled();
			if (onNavigate) expect(onNavigate).not.toHaveBeenCalled();
		}
	);

	it("a click nothing took is routed once, then the sheet closes once", async () => {
		const onNavigate = mock();
		expect(await clickRow("Leads", {}, onNavigate)).toHaveBeenCalledTimes(1);
		expect(onNavigate.mock.calls).toEqual([["/leads", "link"]]);
		expect(navigate).not.toHaveBeenCalled();
	});

	it("a click nothing took goes to setRouter's router without onNavigate", async () => {
		expect(await clickRow("Leads")).toHaveBeenCalledTimes(1);
		expect(navigate.mock.calls).toEqual([["/leads"]]);
	});

	describe.each([false, true])("already prevented: %p", (prevented) => {
		beforeEach(() => {
			if (prevented) html.addEventListener("click", prevent);
		});

		it.each([
			["ctrl", { ctrlKey: true }],
			["meta", { metaKey: true }],
			["shift", { shiftKey: true }],
			["alt", { altKey: true }],
			["middle button", { button: 1 }],
		])("a %s click leaves the sheet open and calls nothing", async (_name, init) => {
			const onNavigate = mock();
			expect(await clickRow("Leads", init, onNavigate)).not.toHaveBeenCalled();
			expect(onNavigate).not.toHaveBeenCalled();
			expect(navigate).not.toHaveBeenCalled();
		});

		it("an external row leaves the sheet open and calls nothing", async () => {
			const onNavigate = mock();
			expect(await clickRow("Status", {}, onNavigate)).not.toHaveBeenCalled();
			expect(onNavigate).not.toHaveBeenCalled();
			expect(navigate).not.toHaveBeenCalled();
		});
	});
});
