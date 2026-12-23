import { describe, expect, it } from "bun:test";
import { defineNav } from "../../src/lib/components/AppShell/define-nav.ts";

const icon = (() => {}) as never;
const nav = defineNav({
	modules: [
		{
			id: "sales",
			label: "Sales",
			icon,
			items: [
				{ path: "/leads", label: "Leads", icon, permission: "leads" },
				{ path: "/orders", label: "Orders", icon, detailTitle: "Order", tab: 2 },
				{ path: "/orders/new", label: "New order", hidden: true },
			],
		},
		{
			id: "admin",
			label: "Admin",
			icon,
			items: [{ path: "/users", label: "Users", icon, permission: "admin" }],
		},
	],
	screens: [{ path: "/account", label: "Account" }],
});
const view = nav.for({ can: (p) => p !== "admin" && p !== "leads", badges: { "/orders": 3 } });

describe("defineNav", () => {
	it("drops what the viewer may not open, and the empty module with it", () => {
		expect(view.modules.map((m) => [m.id, m.basePath, m.badge, m.items.length])).toEqual([
			["sales", "/orders", 3, 1],
		]);
		expect(view.tabs).toEqual(["/orders"]);
		expect(view.title("/users")).toBeUndefined();
	});

	it("prefers a literal segment over a parameter declared before it", () => {
		const items = [
			{ path: "/orders/:id", label: "Order", hidden: true },
			{ path: "/orders/new", label: "New order", hidden: true },
		];
		const nav = defineNav({ modules: [{ id: "s", label: "S", icon, items }] });
		expect(nav.for().title("/orders/new")).toBe("New order");
		expect(nav.for().title("/orders/7")).toBe("Order");
	});

	it("titles record pages, forms and screens with no menu row", () => {
		expect(view.title("/orders/42")).toBe("Order");
		expect(view.title("/orders/new")).toBe("New order");
		expect(view.title("/account")).toBe("Account");
		expect(view.crumbs("/orders/42")).toEqual([
			{ label: "Sales", href: "/orders" },
			{ label: "Orders", href: "/orders" },
			{ label: "Order" },
		]);
	});
});
