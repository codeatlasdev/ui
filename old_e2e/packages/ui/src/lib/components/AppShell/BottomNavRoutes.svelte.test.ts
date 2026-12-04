import { Bell, FileText, Home, Inbox, Settings, Users } from "@lucide/svelte";
import { describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { pointer } from "../../../../tests/pointer";
import { settled } from "../../../../tests/settled";
import { VIEWPORTS } from "../../../../tests/viewports";
import BottomNav from "./BottomNav.svelte";
import type { NavDestination } from "./types";

const icons = [Home, FileText, Users, Inbox, Bell, Settings, Home, Inbox];
const names = ["Hoje", "Propostas", "Clientes", "Avisos", "Pedidos", "Ajustes", "Metas", "Ajuda"];
const eight: NavDestination[] = names.map((label, i) => ({
	label,
	href: `/${label.toLowerCase()}`,
	icon: icons[i],
}));
const bar = () => page.getByRole("navigation", { name: "Module navigation" });

describe("BottomNav route destinations (#1174)", () => {
	it("marks the tab of the route prefix current", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const screen = await render(BottomNav, {
			destinations: eight.slice(0, 4),
			activeHref: "/propostas/12",
			onNavigate: vi.fn(),
		});
		await expect
			.element(bar().getByRole("link", { name: "Propostas" }))
			.toHaveAttribute("aria-current", "page");
		await expect
			.element(bar().getByRole("link", { name: "Hoje" }))
			.not.toHaveAttribute("aria-current");
		expect(bar().getByRole("link", { name: "Propostas" }).element().getAttribute("href")).toBe(
			"/propostas"
		);
		await settled();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("does not call a root tab current on every route", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		await render(BottomNav, {
			destinations: [{ label: "Home", href: "/", icon: Home }, ...eight.slice(1, 3)],
			activeHref: "/propostas",
			onNavigate: vi.fn(),
		});
		await expect
			.element(bar().getByRole("link", { name: "Home" }))
			.not.toHaveAttribute("aria-current");
	});

	it("keeps 4 tabs and More for 8 destinations with primary 5", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		await render(BottomNav, { destinations: eight, primary: 5, onNavigate: vi.fn() });
		expect(bar().getByRole("link").elements()).toHaveLength(4);
		expect(bar().getByRole("button", { name: "More" }).elements()).toHaveLength(1);
	});

	it("lists the destinations that did not fit as links in More", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const onNavigate = vi.fn();
		const screen = await render(BottomNav, {
			destinations: eight,
			activeHref: "/ajuda",
			onNavigate,
		});
		await expect
			.element(bar().getByRole("button", { name: "More" }))
			.toHaveAttribute("aria-current", "page");
		await bar().getByRole("button", { name: "More" }).click();
		const dialog = page.getByRole("dialog", { name: "More" });
		await expect
			.element(dialog.getByRole("link", { name: "Ajuda" }))
			.toHaveAttribute("aria-current", "page");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		await dialog.getByRole("link", { name: "Metas" }).click();
		expect(onNavigate).toHaveBeenCalledExactlyOnceWith("/metas");
		await expect.element(page.getByRole("dialog", { name: "More" })).not.toBeInTheDocument();
	});

	it("draws a badge of 150 as 99+", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		await render(BottomNav, {
			destinations: eight.slice(0, 3).map((d, i) => (i === 1 ? { ...d, badge: 150 } : d)),
			onNavigate: vi.fn(),
		});
		const badge = bar()
			.getByRole("link", { name: /^Propostas/ })
			.element()
			.querySelector(".ca-nav-module-badge");
		expect(badge?.getAttribute("data-count")).toBe("99+");
		await expect.element(bar().getByRole("link", { name: "Propostas, 150 unread" })).toBeVisible();
	});

	it("calls onPreload with the href on pointerdown", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const onPreload = vi.fn();
		await render(BottomNav, { destinations: eight.slice(0, 3), onPreload, onNavigate: vi.fn() });
		pointer(bar().getByRole("link", { name: "Clientes" }).element(), "pointerdown");
		expect(onPreload).toHaveBeenCalledExactlyOnceWith("/clientes");
	});

	it("marks the tapped destination current before the route changes", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const screen = await render(BottomNav, {
			destinations: eight.slice(0, 3),
			activeHref: "/hoje",
			onNavigate: vi.fn(),
		});
		const target = bar().getByRole("link", { name: "Clientes" });
		pointer(target.element(), "pointerdown");
		await expect.element(target).toHaveAttribute("aria-current", "page");
		await expect
			.element(bar().getByRole("link", { name: "Hoje" }))
			.not.toHaveAttribute("aria-current");
		// The press became a scroll (pointercancel): the route's tab answers again.
		pointer(target.element(), "pointercancel");
		await expect
			.element(bar().getByRole("link", { name: "Hoje" }))
			.toHaveAttribute("aria-current", "page");
		// A real tap: current until the route arrives, and then the route decides.
		pointer(target.element(), "pointerdown");
		await screen.rerender({ activeHref: "/propostas" });
		await expect
			.element(bar().getByRole("link", { name: "Propostas" }))
			.toHaveAttribute("aria-current", "page");
	});

	it("a modified click (new tab) does not leave the tab lit", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		await render(BottomNav, {
			destinations: eight.slice(0, 3),
			activeHref: "/hoje",
			onNavigate: vi.fn(),
		});
		const target = bar().getByRole("link", { name: "Clientes" });
		pointer(target.element(), "pointerdown");
		const click = new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey: true });
		document.addEventListener("click", (e) => e.preventDefault(), { once: true });
		target.element().dispatchEvent(click);
		await expect
			.element(bar().getByRole("link", { name: "Hoje" }))
			.toHaveAttribute("aria-current", "page");
		await expect.element(target).not.toHaveAttribute("aria-current");
	});

	it("leaves a modified click to the browser", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const onNavigate = vi.fn();
		await render(BottomNav, { destinations: eight.slice(0, 3), onNavigate });
		const link = bar().getByRole("link", { name: "Clientes" }).element();
		const click = new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey: true });
		// What the browser would do after the click: record it, and keep this test page where it is.
		let left = false;
		const guard = (e: Event) => {
			left = !e.defaultPrevented;
			e.preventDefault();
		};
		document.addEventListener("click", guard);
		link.dispatchEvent(click);
		document.removeEventListener("click", guard);
		expect(onNavigate).not.toHaveBeenCalled();
		expect(left).toBe(true);
	});
});

describe("BottomNav tabs (#1238)", () => {
	const modules = names.slice(0, 6).map((label, i) => ({
		id: label.toLowerCase(),
		label,
		icon: icons[i],
		basePath: `/${label.toLowerCase()}`,
		items: [],
	}));

	it("shows the chosen modules in order and moves the rest to More", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const onSelect = vi.fn();
		await render(BottomNav, {
			modules,
			activeIndex: 0,
			onSelect,
			tabs: ["ajustes", "propostas"],
		});
		const tabs = bar().getByRole("button").elements();
		expect(tabs.map((b) => b.textContent?.trim())).toEqual(["Ajustes", "Propostas", "More"]);
		await bar().getByRole("button", { name: "More" }).click();
		await page
			.getByRole("dialog", { name: "More" })
			.getByRole("button", { name: "Clientes" })
			.click();
		expect(onSelect).toHaveBeenCalledExactlyOnceWith(2);
	});

	it("preloads the first route of a module tab on pointerdown", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const onPreload = vi.fn();
		const withItems = modules.map((m) => ({
			...m,
			items: [{ id: m.id, label: m.label, icon: m.icon, path: `${m.basePath}/inicio` }],
		}));
		await render(BottomNav, { modules: withItems, activeIndex: 0, onPreload });
		pointer(bar().getByRole("button", { name: "Propostas" }).element(), "pointerdown");
		expect(onPreload).toHaveBeenCalledExactlyOnceWith("/propostas/inicio");
	});

	it("has no More tab when every module is a tab", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		await render(BottomNav, {
			modules,
			activeIndex: 0,
			onSelect: vi.fn(),
			tabs: modules.map((m) => m.id),
		});
		expect(bar().getByRole("button", { name: "More" }).elements()).toHaveLength(0);
	});
});
