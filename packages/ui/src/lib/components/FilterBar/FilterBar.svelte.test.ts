import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { setLocale } from "../../i18n/index.js";
import FilterBarHarness from "./FilterBarHarness.test.svelte";

/** Two animation frames: `announce` writes its text on the next one, so a message that was going to come has come. */
const frames = () =>
	new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
const live = () => document.querySelector("[data-ca-announcer=polite]")?.textContent ?? "";

beforeEach(() => history.replaceState(null, "", "/?tab=b"));
afterEach(() => {
	setLocale("en");
	history.replaceState(null, "", "/");
});

async function choose(screen: Awaited<ReturnType<typeof render>>, name: string, option: string) {
	await screen.getByRole("button", { name }).click();
	await screen.getByRole("option", { name: option }).click();
}

describe("FilterBar instant", () => {
	it("every choice replaces the URL and keeps focus on the control", async () => {
		const before = history.length;
		const screen = await render(FilterBarHarness, { mode: "instant" });
		await choose(screen, "Status", "Open");
		expect(location.search).toBe("?tab=b&status=open");
		expect(history.length).toBe(before);
		await expect.element(screen.getByRole("button", { name: "Status", exact: true })).toHaveFocus();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("a chip removes only its own key", async () => {
		history.replaceState(null, "", "/?tab=b&status=open&owner=me");
		const screen = await render(FilterBarHarness, { mode: "instant" });
		await screen.getByRole("button", { name: "Remove Status: Open" }).click();
		expect(location.search).toBe("?tab=b&owner=me");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("Clear all drops every filter and keeps the other params", async () => {
		history.replaceState(null, "", "/?tab=b&status=open&owner=me");
		const screen = await render(FilterBarHarness, { mode: "instant" });
		await screen.getByRole("button", { name: "Clear all" }).click();
		expect(location.search).toBe("?tab=b");
		expect(screen.getByRole("group", { name: "Active filters" }).elements()).toHaveLength(0);
	});

	it("announces the count once per change, not on open", async () => {
		const region = document.querySelector("[data-ca-announcer=polite]");
		if (region) region.textContent = "";
		const screen = await render(FilterBarHarness, { mode: "instant", count: 12 });
		await frames();
		expect(live()).toBe("");
		await screen.rerender({ count: 5 });
		await expect.poll(live).toBe("5 results");
		await screen.rerender({ count: 5 });
		await screen.rerender({ count: 0 });
		await expect.poll(live).toBe("No results");
	});

	it("zero results shows the filters and both actions", async () => {
		history.replaceState(null, "", "/?tab=b&status=open&owner=me");
		const screen = await render(FilterBarHarness, { mode: "instant", count: 0 });
		await expect.element(screen.getByText("Nothing matches the filters in force.")).toBeVisible();
		expect(
			screen.getByRole("button", { name: "Remove Owner: Me" }).elements().length
		).toBeGreaterThan(0);
		await screen.getByRole("button", { name: "Remove last filter" }).click();
		expect(location.search).toBe("?tab=b&status=open");
		await screen.getByRole("button", { name: "Clear filters" }).click();
		expect(location.search).toBe("?tab=b");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});

describe("FilterBar apply", () => {
	it("applies only on 'Show N results'; closing drops the draft", async () => {
		const previewCount = vi.fn(async (d: Record<string, string>) => (d.status === "open" ? 7 : 12));
		const screen = await render(FilterBarHarness, { mode: "apply", previewCount });
		await screen.getByRole("button", { name: "Filters" }).click();
		await choose(screen, "Status", "Open");
		expect(location.search).toBe("?tab=b");
		await expect.element(screen.getByRole("button", { name: "Show 7 results" })).toBeVisible();
		await userEvent.keyboard("{Escape}");
		await userEvent.keyboard("{Escape}");
		await expect.element(screen.getByRole("dialog")).not.toBeInTheDocument();
		expect(location.search).toBe("?tab=b");
		await screen.getByRole("button", { name: "Filters" }).click();
		await expect
			.element(screen.getByRole("button", { name: "Status", exact: true }))
			.toHaveTextContent("Status");
		await choose(screen, "Status", "Open");
		await screen.getByRole("button", { name: /Show 7 results/ }).click();
		expect(location.search).toBe("?tab=b&status=open");
		await expect.element(screen.getByRole("button", { name: /Filters\s*,\s*1/ })).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("Clear resets the draft, not the URL", async () => {
		history.replaceState(null, "", "/?tab=b&status=open");
		const screen = await render(FilterBarHarness, { mode: "apply" });
		await screen.getByRole("button", { name: /Filters/ }).click();
		await screen.getByRole("button", { name: "Clear" }).click();
		expect(location.search).toBe("?tab=b&status=open");
		await screen.getByRole("button", { name: "Show results" }).click();
		expect(location.search).toBe("?tab=b");
	});

	it("opens in a sheet at 390 px by default", async () => {
		await page.viewport(390, 844);
		const screen = await render(FilterBarHarness, {});
		await expect.element(screen.getByRole("button", { name: "Filters" })).toBeVisible();
		expect(screen.getByRole("button", { name: /^Status/ }).elements()).toHaveLength(0);
		await page.viewport(1440, 900);
		await expect
			.poll(() => screen.getByRole("button", { name: /^Status/ }).elements().length)
			.toBe(1);
	});

	it("names follow the locale", async () => {
		setLocale("pt-BR");
		history.replaceState(null, "", "/?tab=b&status=open");
		const screen = await render(FilterBarHarness, { mode: "instant" });
		await expect.element(screen.getByRole("button", { name: "Limpar tudo" })).toBeVisible();
	});
});
