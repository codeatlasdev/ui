import { describe, expect, it } from "bun:test";
import { phoneTabs } from "../../src/lib/components/AppShell/phone-nav.ts";
import type { NavItem, NavModule } from "../../src/lib/components/AppShell/types.ts";

const icon = (() => {}) as never;
const item = (path: string, more: Partial<NavItem> = {}) => ({
	id: path,
	path,
	label: path,
	icon,
	...more,
});
const mod = (id: string, items: NavItem[], pathPrefixes?: string[]): NavModule => ({
	id,
	label: id,
	icon,
	basePath: items[0].path,
	pathPrefixes,
	items,
});
const modules = [
	mod("home", [item("/"), item("/feed")], ["/account"]),
	mod("sales", [item("/sales"), item("/sales/goals", { badge: 2 })]),
	mod(
		"hr",
		[item("/hr/team", { badge: 1, badgeTone: "error", badgeLabel: "1 late" })],
		["/hr/new"]
	),
];
const phone = phoneTabs({ tabs: ["/", "sales"] });
const active = (path: string, from = modules, nav = phone) => {
	const { bar } = nav(from, path, true);
	return bar.modules[bar.activeIndex]?.id;
};

describe("phone navigation from the modules", () => {
	it("lists every screen that is not on the bar, once", () => {
		const { bar } = phone(modules, "/", true);
		expect(bar.tabs).toEqual(["/", "sales"]);
		expect(bar.groups?.flatMap((g) => g.rows.map((r) => r.href))).toEqual([
			"/feed",
			"/sales/goals",
			"/hr/team",
		]);
	});

	it("marks the tab that owns the screen, else More", () => {
		expect(active("/")).toBe("/");
		expect(active("/sales/goals")).toBe("sales");
		expect(active("/hr/team")).toBe("ca-phone-more");
		expect(active("/feed")).toBe("ca-phone-more");
	});

	it("marks what the desktop rail marks on a screen with no menu row", () => {
		expect(active("/hr/new")).toBe("ca-phone-more");
		// `/account` sits below the Home module on the rail.
		expect(active("/account")).toBe("ca-phone-more");
		expect(active("/account", modules, phoneTabs({ tabs: ["home", "sales"] }))).toBe("home");
		expect(active("/nowhere", modules.slice(1))).toBeUndefined();
	});

	it("marks a module tab at / on every screen of the module", () => {
		expect(active("/feed", modules, phoneTabs({ tabs: ["home"] }))).toBe("home");
	});

	it("lists modules under More when no sheet can list screens", () => {
		const { bar } = phone(modules, "/hr/team", false);
		expect(bar.groups).toBeUndefined();
		expect(bar.modules[bar.activeIndex]?.id).toBe("hr");
	});

	it("counts on More only what no module tab shows, in the first badge's colour", () => {
		const more = phone(modules, "/", true).bar.modules.at(-1);
		expect([more?.badge, more?.badgeTone]).toEqual([1, "error"]);
	});

	it("offers Back on every screen but a tab's own, trailing slash or not", () => {
		const pushed = (path: string) => phone(modules, path, true).pushed;
		expect([pushed("/"), pushed("/sales/"), pushed("/sales/goals")]).toEqual([false, false, true]);
	});
});
