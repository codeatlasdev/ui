import { describe, expect, it, vi } from "vitest";
import { cdp, page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { settled } from "../../../../tests/settled";
import { VIEWPORTS } from "../../../../tests/viewports";
import { reducedMotion } from "../../stores/reduced-motion.svelte";
import Toaster from "../Toast/Toaster.svelte";
import Harness from "./AppShellHarness.test.svelte";

const visible = (el: Element | null) => !!el?.checkVisibility();
const q = (sel: string) => document.querySelector(sel);

/** Resolves once the shell offset (inline var + painted left edge) is unchanged for `frames` frames in a row. */
async function settledOffset(main: () => HTMLElement, frames = 30): Promise<void> {
	const read = () =>
		`${main().style.getPropertyValue("--ca-main-ml")}|${main().getBoundingClientRect().left}`;
	let last = read();
	let still = 0;
	while (still < frames) {
		await new Promise((r) => requestAnimationFrame(() => r(null)));
		const now = read();
		still = now === last ? still + 1 : 0;
		last = now;
	}
}

describe("AppShellLayout: desktop", () => {
	it("shows rail + panel, hides bottom nav and mobile header", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { pathname: "/app/dashboard" });

		await expect.poll(() => q(".ca-panel")).not.toBeNull();
		expect(visible(q(".ca-rail"))).toBe(true);
		expect(visible(q(".ca-panel"))).toBe(true);
		expect(visible(q(".ca-bottom-nav"))).toBe(false);
		expect(visible(q(".ca-mobile-header"))).toBe(false);

		// Rail module buttons are reachable; panel exposes the section links
		await expect.element(screen.getByRole("button", { name: "Application" })).toBeVisible();
		await expect.element(screen.getByRole("link", { name: "Dashboard" })).toBeVisible();
		await expect.element(screen.getByRole("heading", { name: "Page content" })).toBeVisible();
	});

	it("marks the active module and active panel link with aria-current", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { pathname: "/app/docs" });
		const rail = page.getByRole("navigation", { name: "Module navigation" }).first();
		await expect
			.element(rail.getByRole("button", { name: "Application" }))
			.toHaveAttribute("aria-current", "page");
		await expect
			.element(rail.getByRole("button", { name: "Settings" }))
			.not.toHaveAttribute("aria-current");
		await expect
			.element(screen.getByRole("link", { name: "Documents 3 unread" }))
			.toHaveAttribute("aria-current", "page");
		await expect
			.element(screen.getByRole("link", { name: "Dashboard" }))
			.not.toHaveAttribute("aria-current");
	});

	it("has module + section navigation landmarks", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		await render(Harness);
		await expect
			.element(page.getByRole("complementary", { name: "Section navigation" }))
			.toBeVisible();
		expect(
			page.getByRole("navigation", { name: "Module navigation" }).elements().length
		).toBeGreaterThanOrEqual(1);
	});

	it("rail click navigates to the module's first path", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const onNavigate = vi.fn();
		const screen = await render(Harness, { pathname: "/app/dashboard", onNavigate });
		const rail = page.getByRole("navigation", { name: "Module navigation" }).first();

		await rail.getByRole("button", { name: "Settings" }).click();
		expect(onNavigate).toHaveBeenCalledExactlyOnceWith("/settings/general");
		await expect.element(screen.getByRole("link", { name: "General" })).toBeVisible();
		await expect.element(screen.getByRole("link", { name: "Security" })).toBeVisible();
	});

	it("rail click on the already-active module does not navigate", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const onNavigate = vi.fn();
		await render(Harness, { pathname: "/app/dashboard", onNavigate });
		const rail = page.getByRole("navigation", { name: "Module navigation" }).first();
		await rail.getByRole("button", { name: "Application" }).click();
		expect(onNavigate).not.toHaveBeenCalled();
	});

	it("derives the active module from pathname", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { pathname: "/settings/security" });
		const rail = page.getByRole("navigation", { name: "Module navigation" }).first();
		await expect
			.element(rail.getByRole("button", { name: "Settings" }))
			.toHaveAttribute("aria-current", "page");
		await expect
			.element(screen.getByRole("link", { name: "Security" }))
			.toHaveAttribute("aria-current", "page");
	});

	it("root item and basePath '/' do not capture other modules (#274)", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { pathname: "/settings/general", root: true });
		const rail = page.getByRole("navigation", { name: "Module navigation" }).first();
		await expect
			.element(rail.getByRole("button", { name: "Settings" }))
			.toHaveAttribute("aria-current", "page");
		await expect
			.element(rail.getByRole("button", { name: "Home" }))
			.not.toHaveAttribute("aria-current");

		// On "/" the root module and its root item are the active ones, and "Reports" is not.
		await screen.rerender({ pathname: "/", root: true });
		await expect
			.element(rail.getByRole("button", { name: "Home" }))
			.toHaveAttribute("aria-current", "page");
		await expect
			.element(screen.getByRole("link", { name: "Overview" }))
			.toHaveAttribute("aria-current", "page");
		await expect
			.element(screen.getByRole("link", { name: "Reports" }))
			.not.toHaveAttribute("aria-current");

		await screen.rerender({ pathname: "/reports/q3", root: true });
		await expect
			.element(screen.getByRole("link", { name: "Overview" }))
			.not.toHaveAttribute("aria-current");
		await expect
			.element(screen.getByRole("link", { name: "Reports" }))
			.toHaveAttribute("aria-current", "page");
	});

	it("omits the panel for a module with a single destination", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		await render(Harness, { pathname: "/settings/general", single: true });
		await expect.poll(() => q(".ca-panel")).toBeNull();
	});

	it("main content shifts right of the sidebar", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		await render(Harness, { pathname: "/app/dashboard" });
		await expect
			.poll(() => (q(".ca-main") as HTMLElement).getBoundingClientRect().left)
			.toBe(52 + 200);
	});

	it("settles on the exact integer offset (never a sub-pixel like 251.984)", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		await render(Harness, { pathname: "/app/dashboard" });
		const main = () => q(".ca-main") as HTMLElement;
		const panelWidth = () => (q(".ca-panel") as HTMLElement | null)?.getBoundingClientRect().width;

		await settledOffset(main);
		// The spring must land on the target, not within `precision` of it.
		expect(main().style.getPropertyValue("--ca-main-ml")).toBe(
			"calc(var(--ca-rail-width) + 200px)"
		);
		expect(main().getBoundingClientRect().left).toBe(252);
		expect(panelWidth()).toBe(200);
	});

	it("settles on the exact integer offset after closing and reopening the panel", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { pathname: "/app/dashboard", full: true });
		const main = () => q(".ca-main") as HTMLElement;

		await screen.getByRole("button", { name: "Close navigation" }).click();
		await settledOffset(main);
		expect(main().style.getPropertyValue("--ca-main-ml")).toBe("calc(var(--ca-rail-width) + 0px)");
		expect(main().getBoundingClientRect().left).toBe(52);

		await screen.getByRole("button", { name: "Open navigation" }).click();
		await settledOffset(main);
		expect(main().style.getPropertyValue("--ca-main-ml")).toBe(
			"calc(var(--ca-rail-width) + 200px)"
		);
		expect(main().getBoundingClientRect().left).toBe(252);
		expect((q(".ca-panel") as HTMLElement).getBoundingClientRect().width).toBe(200);
	});

	it("paints the offset the spring computed, frame by frame (no extra CSS smoothing)", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { pathname: "/app/dashboard", full: true });
		const main = () => q(".ca-main") as HTMLElement;
		await settledOffset(main);

		await screen.getByRole("button", { name: "Close navigation" }).click();
		let mismatched = 0;
		for (let i = 0; i < 90; i++) {
			await new Promise((r) => requestAnimationFrame(() => r(null)));
			const m = /calc\(52px \+ ([\d.e-]+)px\)/.exec(main().style.getPropertyValue("--ca-main-ml"));
			// Layout snaps to 1/64px: compare at that resolution.
			if (Math.abs(52 + Number(m?.[1]) - main().getBoundingClientRect().left) > 1 / 64)
				mismatched++;
		}
		expect(mismatched).toBe(0);
	});

	it("with reduced motion the offset is the exact target immediately", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		await cdp().send("Emulation.setEmulatedMedia", {
			features: [{ name: "prefers-reduced-motion", value: "reduce" }],
		});
		try {
			reducedMotion.init();
			const screen = await render(Harness, { pathname: "/app/dashboard", full: true });
			const main = () => q(".ca-main") as HTMLElement;
			await settledOffset(main);

			await screen.getByRole("button", { name: "Close navigation" }).click();
			// No spring frames: one frame after the click the offset is already the exact target.
			await new Promise((r) => requestAnimationFrame(() => r(null)));
			await new Promise((r) => requestAnimationFrame(() => r(null)));
			expect(main().style.getPropertyValue("--ca-main-ml")).toBe(
				"calc(var(--ca-rail-width) + 0px)"
			);
			expect(main().getBoundingClientRect().left).toBe(52);
		} finally {
			await cdp().send("Emulation.setEmulatedMedia", { features: [] });
		}
	});

	it("renders brand, railBottom and a panel toggle", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { pathname: "/app/dashboard", full: true });
		await expect.element(screen.getByText("Brand").first()).toBeVisible();
		await expect.element(screen.getByRole("button", { name: "Account" })).toBeVisible();
		await expect.poll(() => q(".ca-panel")).not.toBeNull();

		await screen.getByRole("button", { name: "Close navigation" }).click();
		await expect.element(screen.getByRole("button", { name: "Open navigation" })).toBeVisible();
		await expect.poll(() => q(".ca-panel")).toBeNull();

		await screen.getByRole("button", { name: "Open navigation" }).click();
		await expect.poll(() => q(".ca-panel")).not.toBeNull();
	});

	it("has no axe violations", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { pathname: "/app/dashboard", full: true });
		await expect
			.poll(() => (q(".ca-panel") as HTMLElement | null)?.getBoundingClientRect().width)
			.toBe(200);
		await settled();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});

describe("AppShellLayout: mobile", () => {
	it("shows bottom nav + mobile header, hides rail and panel", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		await render(Harness, { pathname: "/app/dashboard" });

		expect(visible(q(".ca-bottom-nav"))).toBe(true);
		expect(visible(q(".ca-mobile-header"))).toBe(true);
		expect(visible(q(".ca-sidebar"))).toBe(false);
		expect(visible(q(".ca-rail"))).toBe(false);
		// main is not offset by the (hidden) sidebar
		expect((q(".ca-main") as HTMLElement).getBoundingClientRect().left).toBe(0);

		const nav = page.getByRole("navigation", { name: "Module navigation" });
		await expect.element(nav.getByRole("button", { name: "Application" })).toBeVisible();
		await expect.element(nav.getByRole("button", { name: "Settings" })).toBeVisible();
	});

	it("mobile header shows the active page title", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		await render(Harness, { pathname: "/app/docs" });
		await expect.element(page.getByRole("banner")).toMatchTextContent("Documents");
	});

	it("bottom nav click calls onNavigate with the module's first path", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const onNavigate = vi.fn();
		await render(Harness, { pathname: "/app/dashboard", onNavigate });
		const nav = page.getByRole("navigation", { name: "Module navigation" });
		await nav.getByRole("button", { name: "Settings" }).click();
		expect(onNavigate).toHaveBeenCalledExactlyOnceWith("/settings/general");
		await expect
			.element(nav.getByRole("button", { name: "Settings" }))
			.toHaveAttribute("aria-current", "page");
	});

	it("renders mobileHeaderActions in the mobile header", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const screen = await render(Harness, { pathname: "/app/dashboard", full: true });
		await expect.element(screen.getByRole("button", { name: "Actions" })).toBeVisible();
	});

	it("has no axe violations", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const screen = await render(Harness, { pathname: "/app/dashboard", full: true });
		await settled();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});

describe("AppShellLayout: breakpoint", () => {
	it("switches to the desktop layout at exactly 900px", async () => {
		await page.viewport(...VIEWPORTS.tablet);
		await render(Harness);
		expect(visible(q(".ca-rail"))).toBe(true);
		expect(visible(q(".ca-bottom-nav"))).toBe(false);
	});
});

// #1172: the switch width is a prop. Default (no prop): the static 900px query, unchanged.
describe("AppShell: mobileBreakpoint", () => {
	const desktopLayout = () =>
		visible(q(".ca-rail")) && !visible(q(".ca-bottom-nav")) && !visible(q(".ca-mobile-header"));
	const mobileLayout = () =>
		visible(q(".ca-bottom-nav")) && visible(q(".ca-mobile-header")) && !visible(q(".ca-rail"));
	const mainLeft = () => (q(".ca-main") as HTMLElement).getBoundingClientRect().left;
	const mode = () => q(".ca-shell")?.getAttribute("data-ca-shell");
	const inset = (side: string) =>
		getComputedStyle(q(".ca-shell") as Element).getPropertyValue(`--ca-shell-inset-${side}`);

	it("768px with 768: rail, no bottom nav", async () => {
		await page.viewport(768, 1024);
		await render(Harness, { mobileBreakpoint: 768 });
		await expect.poll(mode).toBe("desktop");
		expect(desktopLayout()).toBe(true);
		await expect.poll(mainLeft).toBe(52 + 200);
	});

	it("767px with 768: bottom nav, no rail", async () => {
		await page.viewport(767, 1024);
		await render(Harness, { mobileBreakpoint: 768 });
		await expect.poll(mode).toBe("mobile");
		expect(mobileLayout()).toBe(true);
		expect(mainLeft()).toBe(0);
		expect(inset("left")).toBe("0px");
	});

	it("899px without it: mobile, as before", async () => {
		await page.viewport(899, 1024);
		await render(Harness);
		expect(mobileLayout()).toBe(true);
		expect(q(".ca-shell")?.hasAttribute("data-ca-shell")).toBe(false);
	});

	it("1000px with 1024: mobile", async () => {
		await page.viewport(1000, 1024);
		await render(Harness, { mobileBreakpoint: 1024 });
		await expect.poll(mobileLayout).toBe(true);
		expect(mainLeft()).toBe(0);
		expect(inset("left")).toBe("0px");
		// The bar registry measures the BottomNav once the layout shows it (#1591).
		await expect.poll(() => inset("bottom")).not.toBe("0px");
	});

	it("follows a resize across the width", async () => {
		await page.viewport(800, 1024);
		await render(Harness, { mobileBreakpoint: 768 });
		await expect.poll(desktopLayout).toBe(true);
		await page.viewport(700, 1024);
		await expect.poll(mobileLayout).toBe(true);
		await page.viewport(800, 1024);
		await expect.poll(desktopLayout).toBe(true);
	});

	it("lifts the Toaster above its bottom nav", async () => {
		await page.viewport(1000, 1024);
		await render(Harness, { mobileBreakpoint: 1024 });
		await render(Toaster, {});
		await expect.poll(mobileLayout).toBe(true);
		const navTop = () => (q(".ca-bottom-nav") as HTMLElement).getBoundingClientRect().top;
		const toasterBottom = () => (q(".ca-toaster") as HTMLElement).getBoundingClientRect().bottom;
		await expect.poll(() => toasterBottom() < navTop()).toBe(true);
	});

	it("keeps the Toaster low beside the rail", async () => {
		await page.viewport(800, 1024);
		await render(Harness, { mobileBreakpoint: 768 });
		await render(Toaster, {});
		await expect.poll(desktopLayout).toBe(true);
		// The BottomNav the media query showed for a frame is hidden again: the registry lets go of it.
		await expect
			.poll(
				() => window.innerHeight - (q(".ca-toaster") as HTMLElement).getBoundingClientRect().bottom
			)
			.toBe(24);
	});

	it("has no axe violations in either layout", async () => {
		await page.viewport(768, 1024);
		const screen = await render(Harness, { full: true, mobileBreakpoint: 768 });
		await expect.poll(desktopLayout).toBe(true);
		await expect
			.poll(() => (q(".ca-panel") as HTMLElement | null)?.getBoundingClientRect().width)
			.toBe(200);
		await settled();
		expect(await checkA11y(screen.container)).toHaveNoViolations();

		await page.viewport(767, 1024);
		await expect.poll(mobileLayout).toBe(true);
		await settled();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});

describe("AppShellLayout: skip link", () => {
	it("is the first tab stop and moves focus to the content region (#main)", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { pathname: "/app/dashboard" });
		await userEvent.tab();
		const link = screen.getByRole("link", { name: "Skip to content" });
		expect(document.activeElement).toBe(link.element());
		await userEvent.keyboard("{Enter}");
		expect(document.activeElement).toBe(q(".ca-shell__content"));
		expect(document.activeElement?.tagName).toBe("MAIN");
		expect(document.querySelectorAll("#main")).toHaveLength(1);
	});

	it("mainId={null} targets the page's own <main id=main>: one id, one main landmark", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { pathname: "/app/dashboard", ownMain: true });
		await userEvent.tab();
		await userEvent.keyboard("{Enter}");
		expect(document.activeElement?.tagName).toBe("MAIN");
		expect(document.activeElement).not.toBe(q(".ca-shell__content"));
		expect(document.querySelectorAll("#main")).toHaveLength(1);
		expect(document.querySelectorAll("main")).toHaveLength(1);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});

describe("AppShellLayout: main landmark", () => {
	it("the content area is the one <main> by default (axe landmark rules pass)", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { pathname: "/app/dashboard", full: true });
		await settled();
		expect(document.querySelectorAll("main")).toHaveLength(1);
		expect(q(".ca-shell__content")?.tagName).toBe("MAIN");
		expect(q(".ca-shell__content")?.contains(q("h1"))).toBe(true);
		expect(
			await checkA11y(screen.container, { runOnly: ["landmark-one-main", "region"] })
		).toHaveNoViolations();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("mainId={null} leaves the landmark to the page: the shell renders a plain div", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		await render(Harness, { pathname: "/app/dashboard", ownMain: true });
		expect(q(".ca-shell__content")?.tagName).toBe("DIV");
		expect(q(".ca-shell__content")?.id).toBe("");
	});

	it("mainId={null} with the page <main> has exactly one landmark and passes axe", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { pathname: "/app/dashboard", ownMain: true, full: true });
		await settled();
		expect(document.querySelectorAll("main")).toHaveLength(1);
		expect(q("main")?.closest(".ca-shell__content")?.tagName).toBe("DIV");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("a custom mainId lands on the <main>", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		await render(Harness, { pathname: "/app/dashboard", mainId: "content" });
		expect(q(".ca-shell__content")?.tagName).toBe("MAIN");
		expect(q(".ca-shell__content")?.id).toBe("content");
	});
});

// #1330: the first run belongs to the shell, not to a tab: no navigation over Continue and Skip.
describe("AppShellLayout: fullscreen (first run)", () => {
	const chrome = [".ca-rail", ".ca-panel", ".ca-bottom-nav", ".ca-mobile-header"];

	for (const name of ["desktop", "mobile"] as const)
		it(`renders no navigation and the page fills the viewport (${name})`, async () => {
			const [w, h] = VIEWPORTS[name];
			await page.viewport(w, h);
			const screen = await render(Harness, { pathname: "/app/dashboard", fullscreen: true });
			await expect.element(screen.getByRole("heading", { name: "Page content" })).toBeVisible();
			for (const sel of chrome) expect(q(sel), sel).toBeNull();
			expect(page.getByRole("navigation").elements()).toHaveLength(0);
			const content = (q(".ca-shell__content") as HTMLElement).getBoundingClientRect();
			expect(content.left).toBe(0);
			expect(content.right).toBe(innerWidth);
			expect(content.top).toBe(0);
			expect(content.bottom).toBe(innerHeight);
			// Contract: a primary button is never under a bar. Its centre hit-tests to itself.
			const button = q("#continue") as HTMLElement;
			const r = button.getBoundingClientRect();
			expect(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)).toBe(button);
			expect(r.bottom).toBeLessThanOrEqual(innerHeight);
			expect(await checkA11y(screen.container)).toHaveNoViolations();
		});

	it("keeps the page mounted when the first run ends, so it can load underneath", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const screen = await render(Harness, { pathname: "/app/dashboard", fullscreen: true });
		const h1 = screen.getByRole("heading", { name: "Page content" }).element();
		expect(q(".ca-bottom-nav")).toBeNull();
		await screen.rerender({ pathname: "/app/dashboard", fullscreen: false });
		await expect.poll(() => q(".ca-bottom-nav")).not.toBeNull();
		expect(screen.getByRole("heading", { name: "Page content" }).element()).toBe(h1);
		expect(visible(q(".ca-bottom-nav"))).toBe(true);
		expect(visible(q(".ca-mobile-header"))).toBe(true);
	});
});
