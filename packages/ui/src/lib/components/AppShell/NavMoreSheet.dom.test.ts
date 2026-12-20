import { describe, expect, it } from "bun:test";
import {
	byRole,
	checkA11y,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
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
