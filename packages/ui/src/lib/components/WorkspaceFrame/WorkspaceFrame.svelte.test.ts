import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import Harness from "./WorkspaceFrame.test.svelte";

const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));
const found = <T extends Element>(el: T | null | undefined, what: string): T => {
	expect(el, what).toBeTruthy();
	return el as T;
};
const q = (c: Element, sel: string) => found(c.querySelector<HTMLElement>(sel), sel);

afterEach(() => page.viewport(1280, 800));

describe("WorkspaceFrame", () => {
	it("fills the viewport with a thin bar and gives the rest to the surface", async () => {
		await page.viewport(1440, 900);
		const { container } = await render(Harness, {});
		const root = q(container, ".ca-wsf");
		const bar = q(container, ".ca-wsf__bar").getBoundingClientRect();
		const surface = q(container, ".ca-wsf__surface").getBoundingClientRect();
		expect(bar.height).toBeLessThanOrEqual(48);
		// The surface is everything under the bar and right of the 48px rail: 88% of the height, not 68%.
		expect(surface.height).toBeGreaterThan(900 * 0.85);
		expect(Math.round(q(container, ".ca-wsf__rail").getBoundingClientRect().width)).toBe(48);
		expect(surface.width).toBeGreaterThan(1440 - 49 - 2);
		expect(getComputedStyle(root).overflow).toBe("hidden");
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("keeps a usable height on a short window", async () => {
		await page.viewport(1200, 300);
		const { container } = await render(Harness, {});
		expect(q(container, ".ca-wsf").getBoundingClientRect().height).toBeGreaterThanOrEqual(
			24 * Number.parseFloat(getComputedStyle(document.documentElement).fontSize) - 1
		);
	});

	it("moves focus to the surface on entry and back to the opener on exit", async () => {
		const opener = document.createElement("button");
		opener.textContent = "Open editor";
		document.body.append(opener);
		opener.focus();
		const { container, unmount } = await render(Harness, {});
		await frame();
		expect(document.activeElement).toBe(q(container, ".ca-wsf__surface"));
		expect(q(container, ".ca-wsf__surface").getAttribute("tabindex")).toBe("-1");
		unmount();
		await frame();
		expect(document.activeElement).toBe(opener);
		opener.remove();
	});

	it("shows notices as chips: a link, a button and a tooltip for the full text", async () => {
		const { container } = await render(Harness, {});
		const link = q(container, "a.ca-wsf__chip");
		expect(link.getAttribute("href")).toBe("/settings");
		expect(link.textContent).toBe("Test mode");
		expect(q(container, "button.ca-wsf__chip").textContent).toBe("Stopped");
		link.focus();
		await frame();
		await frame();
		expect(document.body.textContent).toContain("Messages are not sent in test mode.");
		expect(container.querySelector(".ca-wsf__banner, [role=alert]")).toBeNull();
	});

	it("Escape leaves when nothing else used it; the back button too", async () => {
		const exits: string[] = [];
		const { container } = await render(Harness, { exits });
		q(container, ".ca-wsf__surface").dispatchEvent(
			new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })
		);
		expect(exits).toEqual(["exit"]);
		Array.from(container.querySelectorAll("button"))
			.find((b) => b.getAttribute("aria-label") === "Back")
			?.click();
		expect(exits).toEqual(["exit", "exit"]);
	});

	it("Escape inside an open menu does not leave", async () => {
		const exits: string[] = [];
		const { container } = await render(Harness, { exits });
		const menu = document.createElement("div");
		menu.setAttribute("role", "menu");
		const item = document.createElement("button");
		menu.append(item);
		q(container, ".ca-wsf__surface").append(menu);
		item.dispatchEvent(
			new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })
		);
		expect(exits).toEqual([]);
	});

	it("a side panel pushes the surface and closes with its button", async () => {
		await page.viewport(1280, 800);
		const { container } = await render(Harness, { sideOpen: true });
		const side = q(container, ".ca-wsf__side");
		expect(side.getAttribute("aria-label")).toBe("Panel");
		const surface = q(container, ".ca-wsf__surface").getBoundingClientRect();
		expect(surface.right).toBeLessThanOrEqual(side.getBoundingClientRect().left + 1);
		expect(await checkA11y(container)).toHaveNoViolations();
		Array.from(container.querySelectorAll("button"))
			.find((b) => b.getAttribute("aria-label") === "Close panel")
			?.click();
		await frame();
		expect(container.querySelector(".ca-wsf__side")).toBeNull();
	});

	it("floating controls sit in the corner they name", async () => {
		const { container } = await render(Harness, {});
		const surface = q(container, ".ca-wsf__surface").getBoundingClientRect();
		const zoom = found(
			Array.from(container.querySelectorAll("button")).find((b) => b.textContent === "Zoom"),
			"zoom"
		).getBoundingClientRect();
		const layers = found(
			Array.from(container.querySelectorAll("button")).find((b) => b.textContent === "Layers"),
			"layers"
		).getBoundingClientRect();
		expect(zoom.right).toBeGreaterThan(surface.right - 40);
		expect(zoom.bottom).toBeGreaterThan(surface.bottom - 40);
		expect(layers.left).toBeLessThan(surface.left + 40);
		expect(layers.top).toBeLessThan(surface.top + 40);
	});

	it("below 900px the rail is a row and the side panel is a sheet", async () => {
		await page.viewport(390, 844);
		const { container } = await render(Harness, { sideOpen: true });
		await frame();
		const rail = q(container, ".ca-wsf__rail");
		expect(getComputedStyle(rail).flexDirection).toBe("row");
		expect(container.querySelector(".ca-wsf__side")).toBeNull();
		expect(document.querySelector("dialog[open]")).not.toBeNull();
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});
