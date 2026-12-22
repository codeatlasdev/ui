import { describe, expect, it } from "bun:test";
import { ShoppingBag } from "@lucide/svelte";
import { byRole, checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import AppForm from "../AppForm/AppForm.svelte";
import AppList from "../AppList/AppList.svelte";
import AppSettings from "../AppSettings/AppSettings.svelte";
import BottomNav from "../AppShell/BottomNav.svelte";
import KpiCard from "../KpiCard/KpiCard.svelte";
import PageShell from "../PageShell/PageShell.svelte";

const page = { title: "Orders", icon: ShoppingBag, tone: "cat-2" } as const;

describe("a module's colour (#2237)", () => {
	for (const [name, Page, props] of [
		["PageShell", PageShell, {}],
		["AppList", AppList, { data: [{ id: 1 }] }],
		["AppForm", AppForm, {}],
		["AppSettings", AppSettings, { tabs: [{ value: "a", label: "General" }] }],
	] as const)
		it(`${name} opens with the icon in its tone, which leaves with the title on a phone (#2242)`, () => {
			const { container } = render(Page as typeof PageShell, { ...page, ...props });
			const tile = container.querySelector('[data-tone="cat-2"]:has(> svg.lucide-shopping-bag)');
			expect(tile?.getAttribute("aria-hidden")).toBe("true");
			expect(tile?.classList.contains("ca-sr-only--shell")).toBe(true);
			expect(byRole(container, "heading", { name: "Orders" }).textContent).toBe("Orders");
		});

	it("a navigation tab wears it, and its name does not change", async () => {
		const modules = [
			{
				id: "o",
				label: "Orders",
				icon: ShoppingBag,
				basePath: "/o",
				tone: "cat-2" as const,
				items: [],
			},
		];
		const { container } = render(BottomNav, { modules, activeIndex: 0, onSelect: () => {} });
		const tab = byRole(container, "button", { name: "Orders" });
		expect(tab.querySelector('[data-tone="cat-2"] > svg')).not.toBeNull();
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("a KpiCard colours the corner icon only when asked", () => {
		const kpi = { title: "Sales", value: 3, hint: "", icon: ShoppingBag };
		const tone = (props: object) =>
			render(KpiCard, { ...kpi, ...props }).container.querySelector<HTMLElement>(".ca-kpi__inner")
				?.dataset.tone;
		expect(tone({})).toBeUndefined();
		expect(tone({ tone: "cat-8" })).toBe("cat-8");
		expect(tone({ iconStyle: "tile" })).toBe("brand");
	});
});
