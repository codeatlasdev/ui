import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { settled } from "../../../../tests/settled";
import { VIEWPORTS } from "../../../../tests/viewports";
import Harness from "./AppShellPanelModes.test.svelte";
import { SHELL_KEY, shellScript } from "./shell-state";

const q = (sel: string) => document.querySelector(sel) as HTMLElement | null;
const rail = () => page.getByRole("navigation", { name: "Module navigation" }).first();
const panelNav = () => page.getByRole("complementary", { name: "Section navigation" });
const html = document.documentElement;

beforeEach(async () => {
	localStorage.clear();
	await page.viewport(...VIEWPORTS.desktop);
});
afterEach(() => {
	for (const a of ["data-ca-panel", "data-ca-module", "data-ca-hydrated"]) html.removeAttribute(a);
});

describe("navigateOnSelect={false} (#1170)", () => {
	it("selects a module in the rail without navigating, and shows its items", async () => {
		const onNavigate = vi.fn();
		await render(Harness, { navigateOnSelect: false, onNavigate });
		await rail().getByRole("button", { name: "Inbox" }).click();
		await expect.element(page.getByRole("link", { name: "Sent mail" })).toBeVisible();
		expect(onNavigate).not.toHaveBeenCalled();
		await expect
			.element(page.getByRole("link", { name: "Sent mail" }))
			.toHaveAttribute("href", "/inbox/sent");
	});

	it("still navigates by default", async () => {
		const onNavigate = vi.fn();
		await render(Harness, { onNavigate });
		await rail().getByRole("button", { name: "Inbox" }).click();
		expect(onNavigate).toHaveBeenCalledWith("/inbox/all");
	});

	it("navigates to a module whose panel would not open, or it would be unreachable", async () => {
		const onNavigate = vi.fn();
		await render(Harness, { navigateOnSelect: false, onNavigate });
		await rail().getByRole("button", { name: "Settings" }).click();
		expect(onNavigate).toHaveBeenCalledWith("/settings/general");
	});
});

describe("panelForSingleItem (#1170)", () => {
	it("opens the panel with the title and the item for a one-destination module", async () => {
		const screen = await render(Harness, {
			pathname: "/settings/general",
			panelForSingleItem: true,
		});
		await expect.element(panelNav()).toBeVisible();
		await expect.element(panelNav().getByText("Settings")).toBeVisible();
		await expect.element(panelNav().getByRole("link", { name: "General" })).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("keeps today's behaviour without the prop: no panel for one destination", async () => {
		await render(Harness, { pathname: "/settings/general" });
		await expect.poll(() => q(".ca-panel")).toBeNull();
	});
});

describe("autoCollapseBelow (#1171)", () => {
	it("starts closed below the width and does not store it", async () => {
		localStorage.setItem(SHELL_KEY, JSON.stringify({ panel: true }));
		await page.viewport(1100, 720);
		await render(Harness, { persistPanel: true, autoCollapseBelow: 1280 });
		await expect.poll(() => q(".ca-panel")).toBeNull();
		expect(JSON.parse(localStorage.getItem(SHELL_KEY) ?? "{}").panel).toBe(true);
		expect(html.getAttribute("data-ca-panel")).toBe("closed");
	});

	it("storing: opening the panel writes panel: true", async () => {
		await page.viewport(1100, 720);
		await render(Harness, { persistPanel: true, autoCollapseBelow: 1280 });
		await expect.poll(() => q(".ca-panel")).toBeNull();
		await rail().getByRole("button", { name: "Home" }).click();
		await expect.element(panelNav()).toBeVisible();
		expect(JSON.parse(localStorage.getItem(SHELL_KEY) ?? "{}").panel).toBe(true);
	});

	it("the pre-paint script closes the panel below the width and leaves storage alone", () => {
		localStorage.setItem(SHELL_KEY, JSON.stringify({ panel: true }));
		const run = (width: number) => {
			html.removeAttribute("data-ca-panel");
			const script = shellScript(false, 1280);
			vi.stubGlobal("innerWidth", width);
			new Function(
				script
					.slice("<script>".length, -"</script>".length)
					.replace(
						'document.currentScript.previousElementSibling.querySelector(".ca-panel__nav")',
						"null"
					)
			)();
			vi.unstubAllGlobals();
			return html.getAttribute("data-ca-panel");
		};
		expect(run(1100)).toBe("closed");
		expect(JSON.parse(localStorage.getItem(SHELL_KEY) ?? "{}").panel).toBe(true);
		expect(run(1440)).toBe("open");
	});

	it("opens from storage at or above the width", async () => {
		await page.viewport(1440, 720);
		await render(Harness, { persistPanel: true, autoCollapseBelow: 1280 });
		await expect.element(panelNav()).toBeVisible();
	});

	it("without the prop a narrow window keeps the stored state", async () => {
		await page.viewport(1100, 720);
		await render(Harness, { persistPanel: true });
		await expect.element(panelNav()).toBeVisible();
	});
});

describe("panelHeader and panelFooter (#1169)", () => {
	it("renders the header snippet in place of the title, at 1280", async () => {
		await render(Harness, { withHeader: true });
		await expect.element(page.getByText("Good morning, Ana (home)")).toBeVisible();
		expect(q(".ca-panel__title")).toBeNull();
	});

	it("pins the footer to the end of the panel", async () => {
		const screen = await render(Harness, { withFooter: true });
		const footer = q(".ca-panel__footer") as HTMLElement;
		await expect.element(page.getByText("Shortcuts of home")).toBeVisible();
		await settled();
		const panel = q(".ca-panel") as HTMLElement;
		expect(Math.round(footer.getBoundingClientRect().bottom)).toBe(
			Math.round(panel.getBoundingClientRect().bottom)
		);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("passes the selected module to both", async () => {
		await render(Harness, { withHeader: true, withFooter: true });
		await rail().getByRole("button", { name: "Inbox" }).click();
		await expect.element(page.getByText("Good morning, Ana (inbox)")).toBeVisible();
		await expect.element(page.getByText("Shortcuts of inbox")).toBeVisible();
	});
});

describe("panelOverride (#1169)", () => {
	it("swaps the panel content without a route change and closes back to the module", async () => {
		const onNavigate = vi.fn();
		const screen = await render(Harness, { onNavigate, withFooter: true });
		await page.getByRole("button", { name: "Avatar" }).click();
		await expect.element(page.getByText("Signed in as Ana")).toBeVisible();
		await expect.element(panelNav().getByText("Account")).toBeVisible();
		expect(q(".ca-panel__footer")).toBeNull();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		await page.getByRole("button", { name: "Close Account" }).click();
		await expect.element(page.getByRole("link", { name: "Start" })).toBeVisible();
		expect(q(".account-body")).toBeNull();
		expect(onNavigate).not.toHaveBeenCalled();
	});

	it("opens the panel for the override when the panel was collapsed", async () => {
		localStorage.setItem(SHELL_KEY, JSON.stringify({ panel: false }));
		await render(Harness, { persistPanel: true });
		await expect.poll(() => q(".ca-panel")).toBeNull();
		await page.getByRole("button", { name: "Avatar" }).click();
		await expect.element(page.getByText("Signed in as Ana")).toBeVisible();
		await page.getByRole("button", { name: "Close Account" }).click();
		await expect.poll(() => q(".ca-panel")).toBeNull();
	});

	it("selecting a module in the rail closes the override", async () => {
		await render(Harness);
		await page.getByRole("button", { name: "Avatar" }).click();
		await expect.element(page.getByText("Signed in as Ana")).toBeVisible();
		await rail().getByRole("button", { name: "Inbox" }).click();
		await expect.poll(() => q(".account-body")).toBeNull();
	});

	it("Escape in the override closes it and shows the module again", async () => {
		await render(Harness);
		await page.getByRole("button", { name: "Avatar" }).click();
		await expect.element(page.getByText("Signed in as Ana")).toBeVisible();
		await page.getByRole("button", { name: "Close Account" }).element().focus();
		await userEvent.keyboard("{Escape}");
		await expect.poll(() => q(".account-body")).toBeNull();
	});
});
