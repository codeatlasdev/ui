import { Home, Settings, Users } from "@lucide/svelte";
import { createRawSnippet } from "svelte";
import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { settled } from "../../../../tests/settled";
import { touchTarget } from "../../../../tests/touch-target";
import { VIEWPORTS } from "../../../../tests/viewports";
import BottomNav from "./BottomNav.svelte";
import MobileHeader from "./MobileHeader.svelte";
import Panel from "./Panel.svelte";
import Rail from "./Rail.svelte";
import type { NavModule } from "./types";

const snip = (html: string) => createRawSnippet(() => ({ render: () => html }));

const modules: NavModule[] = [
	{
		id: "app",
		label: "Application",
		icon: Home,
		basePath: "/app",
		items: [
			{ id: "dash", label: "Dashboard", icon: Home, path: "/app/dashboard" },
			{ id: "novo", label: "What's new", icon: Home, path: "/app/news", isNew: true },
			{ id: "docs", label: "Messages", icon: Home, path: "/app/msgs", badge: 120 },
			{
				label: "Admin",
				collapsible: false,
				items: [{ id: "usr", label: "Users", icon: Users, path: "/app/users" }],
			},
		],
	},
	{
		id: "cfg",
		label: "Settings",
		icon: Settings,
		basePath: "/settings",
		items: [{ id: "gen", label: "General", icon: Settings, path: "/settings/general" }],
	},
];

describe("Rail", () => {
	it("renders one labelled button per module and flags the active one", async () => {
		const screen = await render(Rail, { modules, activeIndex: 1, onSelect: vi.fn() });
		await expect
			.element(screen.getByRole("navigation", { name: "Module navigation" }))
			.toBeVisible();
		await expect
			.element(screen.getByRole("button", { name: "Settings" }))
			.toHaveAttribute("aria-current", "page");
		await expect
			.element(screen.getByRole("button", { name: "Application" }))
			.not.toHaveAttribute("aria-current");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("calls onSelect with the module index", async () => {
		const onSelect = vi.fn();
		const screen = await render(Rail, { modules, activeIndex: 0, onSelect });
		await screen.getByRole("button", { name: "Settings" }).click();
		expect(onSelect).toHaveBeenCalledExactlyOnceWith(1);
	});

	it("is operable with the keyboard", async () => {
		const onSelect = vi.fn();
		const screen = await render(Rail, { modules, activeIndex: 0, onSelect });
		// One tab stop for the dock: the arrow keys move between the modules (#820).
		screen.getByRole("button", { name: "Application" }).element().focus();
		await userEvent.keyboard("{ArrowDown}");
		await userEvent.keyboard("{Enter}");
		expect(onSelect).toHaveBeenCalledExactlyOnceWith(1);
	});

	it("renders brand and bottom slots; the default mark is decorative", async () => {
		const screen = await render(Rail, {
			modules,
			activeIndex: 0,
			onSelect: vi.fn(),
			brand: snip("<span>Logo</span>"),
			bottom: snip("<button type='button'>Profile</button>"),
		});
		await expect.element(screen.getByText("Logo")).toBeVisible();
		await expect.element(screen.getByRole("button", { name: "Profile" })).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	describe("dock magnification (#296)", () => {
		const boxOf = (el: Element) => {
			const r = el.getBoundingClientRect();
			return [r.left, r.top, r.width, r.height];
		};
		const glyphOf = (btn: Element) => btn.querySelector("svg") as SVGElement;
		const hoverFirst = async (screen: Awaited<ReturnType<typeof render>>) => {
			const first = screen.getByRole("button", { name: "Application" }).element();
			const r = first.getBoundingClientRect();
			first.dispatchEvent(
				new MouseEvent("mousemove", {
					bubbles: true,
					clientX: r.left + r.width / 2,
					clientY: r.top + r.height / 2,
				})
			);
			return first;
		};

		it("grows the glyph, never the button, so hover cannot cover the active neighbour", async () => {
			const screen = await render(Rail, { modules, activeIndex: 1, onSelect: vi.fn() });
			const first = screen.getByRole("button", { name: "Application" }).element();
			const active = screen.getByRole("button", { name: "Settings" }).element();
			const before = [boxOf(first), boxOf(active)];
			await hoverFirst(screen);
			await expect
				.poll(() => new DOMMatrix(getComputedStyle(glyphOf(first)).transform).a)
				.toBeGreaterThan(1.1);
			expect(getComputedStyle(first).transform).toBe("none");
			expect([boxOf(first), boxOf(active)]).toEqual(before);
		});

		it("is off when the motion scale is 0 (motion.scale: 0, prefers-reduced-motion)", async () => {
			const screen = await render(Rail, { modules, activeIndex: 1, onSelect: vi.fn() });
			const first = await hoverFirst(screen);
			const scaleX = () => new DOMMatrix(getComputedStyle(glyphOf(first)).transform).a;
			// Same pointer position: magnified at the default scale, flat once the scale is 0.
			await expect.poll(scaleX).toBeGreaterThan(1.1);
			document.documentElement.style.setProperty("--ca-motion-scale", "0");
			try {
				await expect.poll(scaleX).toBe(1);
			} finally {
				document.documentElement.style.removeProperty("--ca-motion-scale");
			}
		});
	});

	it("hides the default CA mark from the accessibility tree", async () => {
		const screen = await render(Rail, { modules, activeIndex: 0, onSelect: vi.fn() });
		expect(screen.container.querySelector(".ca-rail__logo")?.getAttribute("aria-hidden")).toBe(
			"true"
		);
	});
});

describe("Panel", () => {
	it("renders the active module title and its links with hrefs", async () => {
		const screen = await render(Panel, {
			modules,
			activeModuleIndex: 0,
			pathname: "/app/dashboard",
			show: true,
			panelW: 200,
		});
		await expect
			.element(screen.getByRole("complementary", { name: "Section navigation" }))
			.toBeVisible();
		await expect.element(screen.getByText("Application")).toBeVisible();
		await expect
			.element(screen.getByRole("link", { name: "Dashboard" }))
			.toHaveAttribute("href", "/app/dashboard");
		await expect
			.element(screen.getByRole("link", { name: "Users" }))
			.toHaveAttribute("href", "/app/users");
		await expect.element(screen.getByText("Admin")).toBeVisible();
	});

	it("marks only the matching link (exact or nested path) as current", async () => {
		const screen = await render(Panel, {
			modules,
			activeModuleIndex: 0,
			pathname: "/app/users/42",
			show: true,
			panelW: 200,
		});
		await expect
			.element(screen.getByRole("link", { name: "Users" }))
			.toHaveAttribute("aria-current", "page");
		await expect
			.element(screen.getByRole("link", { name: "Dashboard" }))
			.not.toHaveAttribute("aria-current");
	});

	// #1181: the badge and the dot named themselves with `aria-label` on a plain span, which ARIA prohibits
	// (a generic element cannot be named), so screen readers may read "Messages 99+" and never "unread".
	// The text sits in an absolutely positioned node, which Chromium separates with a space.
	it("puts the unread count and the new-dot in the link name as text", async () => {
		const screen = await render(Panel, {
			modules,
			activeModuleIndex: 0,
			pathname: "/app/dashboard",
			show: true,
			panelW: 200,
		});
		const messages = screen.getByRole("link", { name: "Messages 120 unread", exact: true });
		await expect.element(messages).toBeVisible();
		await expect
			.element(screen.getByRole("link", { name: "What's new New", exact: true }))
			.toBeVisible();
		const badge = messages.element().querySelector(".ca-nav-item__badge") as HTMLElement;
		expect(badge.textContent?.trim()).toBe("99+");
		expect(badge.getAttribute("aria-hidden")).toBe("true");
		const named = [...screen.container.querySelectorAll(".ca-nav-item [aria-label]")].filter(
			(el) => !el.getAttribute("role") && !el.matches("a, button, input, nav, section")
		);
		expect(named.map((el) => el.className)).toEqual([]);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("renders nothing when hidden and fully collapsed", async () => {
		const screen = await render(Panel, {
			modules,
			activeModuleIndex: 0,
			pathname: "/app/dashboard",
			show: false,
			panelW: 0,
		});
		expect(screen.container.querySelector(".ca-panel")).toBeNull();
	});

	it("stays mounted while animating closed (panelW > 1)", async () => {
		const screen = await render(Panel, {
			modules,
			activeModuleIndex: 0,
			pathname: "/app/dashboard",
			show: false,
			panelW: 40,
		});
		expect(screen.container.querySelector(".ca-panel")).not.toBeNull();
	});

	it("uses the panelW prop as its rendered width", async () => {
		const screen = await render(Panel, {
			modules,
			activeModuleIndex: 0,
			pathname: "/app/dashboard",
			show: true,
			panelW: 200,
		});
		await expect
			.poll(() => screen.container.querySelector(".ca-panel")?.getBoundingClientRect().width)
			.toBe(200);
	});
});

describe("BottomNav", () => {
	it("is visible on mobile with a button per module and current state", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const screen = await render(BottomNav, { modules, activeIndex: 0, onSelect: vi.fn() });
		const nav = screen.getByRole("navigation", { name: "Module navigation" });
		await expect.element(nav).toBeVisible();
		await expect
			.element(nav.getByRole("button", { name: "Application" }))
			.toHaveAttribute("aria-current", "page");
		await expect
			.element(nav.getByRole("button", { name: "Settings" }))
			.not.toHaveAttribute("aria-current");
		await settled();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("is hidden on desktop", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(BottomNav, { modules, activeIndex: 0, onSelect: vi.fn() });
		expect(screen.container.querySelector(".ca-bottom-nav")?.checkVisibility()).toBe(false);
	});

	it("calls onSelect with the module index", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const onSelect = vi.fn();
		const screen = await render(BottomNav, { modules, activeIndex: 0, onSelect });
		await screen.getByRole("button", { name: "Settings" }).click();
		expect(onSelect).toHaveBeenCalledExactlyOnceWith(1);
	});

	it("shows at most 5 modules", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const many = Array.from({ length: 7 }, (_, i) => ({
			...modules[0],
			id: `m${i}`,
			label: `Mod ${i}`,
		}));
		const screen = await render(BottomNav, { modules: many, activeIndex: 0, onSelect: vi.fn() });
		expect(screen.getByRole("button").elements()).toHaveLength(5);
	});

	it("touch targets are at least 44px tall", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const screen = await render(BottomNav, { modules, activeIndex: 0, onSelect: vi.fn() });
		const rect = screen
			.getByRole("button", { name: "Application" })
			.element()
			.getBoundingClientRect();
		expect(rect.height).toBeGreaterThanOrEqual(touchTarget());
	});
});

describe("MobileHeader", () => {
	it("renders the title inside a banner landmark", async () => {
		const screen = await render(MobileHeader, { title: "Documents" });
		await expect.element(screen.getByRole("banner")).toBeVisible();
		await expect.element(screen.getByText("Documents")).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("renders leading and trailing slots", async () => {
		const screen = await render(MobileHeader, {
			title: "Documents",
			leading: snip("<span>Brand</span>"),
			trailing: snip("<button type='button'>Menu</button>"),
		});
		await expect.element(screen.getByText("Brand")).toBeVisible();
		await expect.element(screen.getByRole("button", { name: "Menu" })).toBeVisible();
	});

	it("titleSlot replaces the plain title text", async () => {
		const screen = await render(MobileHeader, {
			title: "Ignored",
			titleSlot: snip("<button type='button'>Session 1</button>"),
		});
		await expect.element(screen.getByRole("button", { name: "Session 1" })).toBeVisible();
		expect(screen.getByText("Ignored").elements()).toHaveLength(0);
	});
});

describe("BottomNav count badge (#896)", () => {
	it("a tab with a count keeps its visible text inside its accessible name", async () => {
		await page.viewport(390, 844);
		const mods = [
			{ id: "home", label: "Home", icon: Home, basePath: "/", items: [], badge: 3 },
			{ id: "team", label: "Team", icon: Users, basePath: "/team", items: [], badge: 120 },
		];
		const screen = await render(BottomNav, { modules: mods, activeIndex: 0, onSelect: vi.fn() });
		await expect
			.element(screen.getByRole("button", { name: "Home, 3 unread", exact: true }))
			.toBeVisible();
		expect(screen.container.querySelector(".ca-nav-module-badge")?.textContent).toBe("");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});
