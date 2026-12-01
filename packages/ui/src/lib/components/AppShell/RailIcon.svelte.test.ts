import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { settled } from "../../../../tests/settled";
import Harness from "./RailIconHarness.test.svelte";

// #671: the community rail: a tile that morphs circle to squircle, a left pill, unread and mention marks.
const tile = (name: string) => page.getByLabelText(name);
const pillHeight = (el: Element) => {
	const pill = el.closest(".ca-rail-icon")?.querySelector(".ca-rail-icon__pill");
	if (!pill) throw new Error("no pill");
	return pill.getBoundingClientRect().height;
};
const radius = (el: Element) => Number.parseFloat(getComputedStyle(el).borderTopLeftRadius);

describe("RailIcon (#671)", () => {
	it("is a link with href and a button without, named by its label", async () => {
		await render(Harness, {});
		await expect.element(page.getByRole("link", { name: "Home" })).toHaveAttribute("href", "#home");
		await expect.element(page.getByRole("button", { name: "Add a server" })).toBeVisible();
	});

	it("the selected tile is the current page and carries the tall pill", async () => {
		await render(Harness, {});
		const home = page.getByRole("link", { name: "Home" });
		await expect.element(home).toHaveAttribute("aria-current", "page");
		await expect.poll(() => pillHeight(home.element())).toBeGreaterThan(30);
	});

	it("pill height tells the state: rest 0, unread a dot, hover short, selected tall", async () => {
		await render(Harness, {});
		await settled();
		const rest = page.getByRole("link", { name: "Explore" });
		const unread = page.getByRole("link", { name: /Forasteros Dev/ });
		const selected = page.getByRole("link", { name: "Home" });
		expect(pillHeight(rest.element())).toBe(0);
		const dot = pillHeight(unread.element());
		const tall = pillHeight(selected.element());
		expect(dot).toBeGreaterThan(0);
		await userEvent.hover(rest);
		await expect.poll(() => pillHeight(rest.element())).toBeGreaterThan(dot);
		expect(pillHeight(rest.element())).toBeLessThan(tall);
		expect(dot).toBeLessThan(tall);
	});

	it("indicator none draws no pill at all", async () => {
		await render(Harness, {});
		const add = page.getByRole("button", { name: "Add a server" });
		expect(add.element().closest(".ca-rail-icon")?.querySelector(".ca-rail-icon__pill")).toBeNull();
	});

	it("unread and mentions are part of the name, and muted silences the dot only", async () => {
		await render(Harness, {});
		await expect.element(tile("Forasteros Dev, unread")).toBeVisible();
		const mention = tile("Design Club, 3 mentions");
		await expect.element(mention).toBeVisible();
		expect(mention.element().querySelector(".ca-rail-icon__badge")?.textContent).toBe("3");
		const muted = tile("Muted server, muted");
		await expect.element(muted).toBeVisible();
		expect(pillHeight(muted.element())).toBe(0);
	});

	it("a squircle is a circle at rest and rounds to a square-ish tile on hover and when selected", async () => {
		await render(Harness, {});
		await settled();
		const dev = page.getByRole("link", { name: /Forasteros Dev/ });
		const home = page.getByRole("link", { name: "Home" });
		const size = dev.element().getBoundingClientRect().width;
		expect(radius(dev.element())).toBeGreaterThanOrEqual(size / 2);
		await expect.poll(() => radius(home.element())).toBeLessThan(size / 2);
		await userEvent.hover(dev);
		await expect.poll(() => radius(dev.element())).toBeLessThan(size / 2);
	});

	it("a circle stays round and a square stays square when hovered", async () => {
		await render(Harness, {});
		await settled();
		const add = page.getByRole("button", { name: "Add a server" });
		const explore = page.getByRole("link", { name: "Explore" });
		const size = add.element().getBoundingClientRect().width;
		await userEvent.hover(add);
		await settled();
		expect(radius(add.element())).toBeGreaterThanOrEqual(size / 2);
		expect(radius(explore.element())).toBeLessThan(size / 2);
	});

	it("shows its label in a tooltip beside the tile on focus", async () => {
		await render(Harness, {});
		await userEvent.tab();
		const first = document.activeElement as HTMLElement;
		const tip = page.getByRole("tooltip");
		await expect
			.element(tip)
			.toHaveTextContent(first.getAttribute("aria-label")?.split(",")[0] ?? "");
		expect(tip.element().getBoundingClientRect().left).toBeGreaterThanOrEqual(
			first.getBoundingClientRect().right
		);
	});

	it("a non-route action runs onclick", async () => {
		const screen = await render(Harness, {});
		await page.getByRole("button", { name: "Add a server" }).click();
		await expect.element(screen.getByTestId("added")).toHaveTextContent("1");
	});

	it("selecting another tile moves the current page", async () => {
		await render(Harness, {});
		await page.getByRole("link", { name: /Design Club/ }).click();
		await expect
			.element(page.getByRole("link", { name: /Design Club/ }))
			.toHaveAttribute("aria-current", "page");
		expect(page.getByRole("link", { name: "Home" }).element().hasAttribute("aria-current")).toBe(
			false
		);
	});

	it("passes axe with every state on screen, tooltip open", async () => {
		await render(Harness, { folderOpen: true });
		await userEvent.tab();
		await expect.element(page.getByRole("tooltip")).toBeVisible();
		await settled();
		expect(await checkA11y(document.body)).toHaveNoViolations();
	});
});

describe("RailGroup (#671)", () => {
	it("is a collapsible folder: closed hides its tiles, open shows them", async () => {
		await render(Harness, {});
		const folder = page.getByRole("button", { name: /^Work/ });
		await expect.element(folder).toHaveAttribute("aria-expanded", "false");
		expect(page.getByRole("link", { name: "Ops" }).elements()).toHaveLength(0);
		await folder.click();
		await expect.element(folder).toHaveAttribute("aria-expanded", "true");
		await expect.element(page.getByRole("link", { name: "Ops" })).toBeVisible();
		await expect.element(page.getByRole("link", { name: "Billing" })).toBeVisible();
		const controls = folder.element().getAttribute("aria-controls") as string;
		expect(
			document.getElementById(controls)?.contains(page.getByRole("link", { name: "Ops" }).element())
		).toBe(true);
		await folder.click();
		await expect.element(page.getByRole("link", { name: "Ops" })).not.toBeInTheDocument();
	});

	it("opens from the keyboard and carries the mention count in its name", async () => {
		await render(Harness, {});
		const folder = page.getByRole("button", { name: "Work, 2 mentions" });
		await expect.element(folder).toBeVisible();
		folder.element().focus();
		await userEvent.keyboard("{Enter}");
		await expect.element(page.getByRole("link", { name: "Ops" })).toBeVisible();
	});

	it("open is bindable", async () => {
		await render(Harness, { folderOpen: true });
		await expect.element(page.getByRole("link", { name: "Billing" })).toBeVisible();
	});
});

describe("RailList reorder (#671)", () => {
	it("lifts a tile with Space, moves it with the arrows and drops it", async () => {
		const onReorder = vi.fn();
		await render(Harness, { onReorder });
		const dev = page.getByRole("link", { name: /Forasteros Dev/ });
		dev.element().focus();
		await userEvent.keyboard(" ");
		await userEvent.keyboard("{ArrowDown}");
		await userEvent.keyboard(" ");
		await expect.poll(() => onReorder.mock.calls.length).toBe(1);
		expect(onReorder).toHaveBeenCalledWith({ id: "dev", from: 1, to: 2 });
	});
});
