import { describe, expect, it } from "bun:test";
import { phoneActiveIndex, phoneNav } from "../../src/lib/components/AppShell/phone-nav.ts";

const icon = (() => {}) as never;
const item = (path: string) => ({ id: path, path, label: path, icon });
const modules = [
	{ id: "home", label: "Home", icon, basePath: "/", items: [item("/"), item("/feed")] },
	{
		id: "sales",
		label: "Sales",
		icon,
		basePath: "/sales",
		items: [item("/sales"), item("/sales/goals")],
	},
	{ id: "hr", label: "People", icon, basePath: "/hr", items: [item("/hr/team")] },
];
const bar = phoneNav(modules, { tabs: ["/", "sales"] }, "More");
const active = (path: string) => bar.modules[phoneActiveIndex(bar.modules, path)]?.label;

describe("phone navigation from the modules", () => {
	it("lists every screen that is not on the bar, once", () => {
		expect(bar.tabs).toEqual(["/", "sales"]);
		expect(bar.groups?.flatMap((g) => g.rows.map((r) => r.href))).toEqual([
			"/feed",
			"/sales/goals",
			"/hr/team",
		]);
	});

	it("marks the tab that owns the screen, else More, else nothing", () => {
		expect(active("/")).toBe("/");
		expect(active("/sales/goals")).toBe("Sales");
		expect(active("/hr/team")).toBe("More");
		expect(active("/feed")).toBe("More");
		expect(active("/nowhere")).toBeUndefined();
	});
});
