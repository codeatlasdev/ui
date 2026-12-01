import { afterEach, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import Harness from "./MasterDetailAside.test.svelte";

const text = (id: string) => document.querySelector(`[data-testid="${id}"]`)?.textContent;
const box = (sel: string) => (document.querySelector(sel) as HTMLElement).getBoundingClientRect();
const frame = () => document.querySelector('[data-testid="frame"]') as HTMLElement;
const visible = (el: Element | null) =>
	!!el && el.getBoundingClientRect().width > 0 && getComputedStyle(el).visibility !== "hidden";

afterEach(() => localStorage.clear());

describe("MasterDetail three regions (#1021)", () => {
	it("the list and aside keep their px width in every state at 1440", async () => {
		await page.viewport(1440, 900);
		const screen = await render(Harness, { width: "1440px" });
		const seen: Array<[number, number, number]> = [];
		const measure = () =>
			seen.push([
				box(".ca-md__master").width,
				box(".ca-md__detail").left,
				box(".ca-md__detail").right,
			]);
		// Nothing selected: the detail shows the empty state, the aside column is reserved but blank.
		measure();
		expect(visible(document.querySelector(".ca-md__aside"))).toBe(false);
		await screen.getByRole("button", { name: "Open maria" }).click();
		await expect.element(screen.getByRole("textbox", { name: "Reply" })).toBeVisible();
		measure();
		expect(box(".ca-md__aside").width).toBe(340);
		await screen.getByRole("button", { name: "Open joao" }).click();
		measure();
		expect(text("aside-open")).toBe("undefined");
		for (const s of seen) expect(s).toEqual(seen[0]);
		expect(seen[0][0]).toBe(360);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("closing the aside keeps the reserved column; reserve=false lets the detail grow", async () => {
		await page.viewport(1440, 900);
		const screen = await render(Harness, { width: "1440px", selected: "maria", asideOpen: false });
		expect(visible(document.querySelector(".ca-md__aside"))).toBe(false);
		const reserved = box(".ca-md__detail").right;
		expect(reserved).toBe(frame().getBoundingClientRect().right - 340);
		screen.unmount();
		await render(Harness, { width: "1440px", selected: "maria", asideOpen: false, reserve: false });
		expect(box(".ca-md__detail").right).toBe(frame().getBoundingClientRect().right);
		expect(box(".ca-md__master").width).toBe(360);
	});

	it("the mode follows the container: three, two, one", async () => {
		await page.viewport(1440, 900);
		await render(Harness, { width: "1440px", selected: "maria" });
		await expect.poll(() => text("mode")).toBe("three");
		frame().style.width = "1000px";
		await expect.poll(() => text("mode")).toBe("two");
		frame().style.width = "600px";
		await expect.poll(() => text("mode")).toBe("one");
		frame().style.width = "1440px";
		await expect.poll(() => text("mode")).toBe("three");
	});

	it("three needs list + detailMin + aside: 1100px is three, 1099px is two", async () => {
		await page.viewport(1440, 900);
		await render(Harness, { width: "1100px", selected: "maria" });
		await expect.poll(() => text("mode")).toBe("three");
		frame().style.width = "1099px";
		await expect.poll(() => text("mode")).toBe("two");
		expect(visible(document.querySelector(".ca-md__aside"))).toBe(false);
		expect(box(".ca-md__detail").width).toBeGreaterThanOrEqual(400);
	});

	it("two: the aside is a closed drawer until asked, then Escape closes it", async () => {
		await page.viewport(1440, 900);
		const screen = await render(Harness, { width: "1000px", selected: "maria" });
		await expect.poll(() => text("mode")).toBe("two");
		expect(visible(document.querySelector(".ca-md__aside"))).toBe(false);
		await screen.getByRole("button", { name: "Open context" }).click();
		const drawer = page.getByRole("dialog", { name: "Contact" });
		await expect.element(drawer).toBeVisible();
		const b = box(".ca-md__aside");
		expect(b.width).toBe(340);
		expect(b.right).toBe(window.innerWidth);
		expect(document.querySelector(".ca-md__aside")?.matches(":modal")).toBe(true);
		expect(await checkA11y(document.body)).toHaveNoViolations();
		await userEvent.keyboard("{Escape}");
		await expect.poll(() => text("aside-open")).toBe("false");
		await expect.poll(() => visible(document.querySelector(".ca-md__aside"))).toBe(false);
	});

	it("one: the drawer opens over the detail and Escape returns to it", async () => {
		await page.viewport(390, 844);
		await render(Harness, { width: "390px", selected: "maria", asideOpen: true });
		await expect.poll(() => text("mode")).toBe("one");
		const drawer = page.getByRole("dialog", { name: "Contact" });
		await expect.element(drawer).toBeVisible();
		expect(box(".ca-md__aside").width).toBeLessThanOrEqual(window.innerWidth);
		await userEvent.keyboard("{Escape}");
		await expect.poll(() => text("aside-open")).toBe("false");
		await expect.element(page.getByRole("dialog", { name: "Chat maria" })).toBeVisible();
	});

	it("one mount: the aside keeps its node crossing from drawer to column", async () => {
		await page.viewport(1440, 900);
		await render(Harness, { width: "1000px", selected: "maria" });
		await expect.poll(() => text("mode")).toBe("two");
		const node = document.querySelector('[data-testid="contact"]');
		frame().style.width = "1440px";
		await expect.poll(() => text("mode")).toBe("three");
		expect(document.querySelector('[data-testid="contact"]')).toBe(node);
		expect(text("mounts")).toBe("1");
		await expect.poll(() => visible(node)).toBe(true);
	});

	it("without an aside nothing changes: two columns, never three", async () => {
		await page.viewport(1440, 900);
		await render(Harness, { width: "1440px", selected: "maria", withAside: false });
		await expect.poll(() => text("mode")).toBe("two");
		expect(document.querySelector(".ca-md__aside")).toBeNull();
	});

	it("persist saves the dragged list width in px and restores it", async () => {
		await page.viewport(1440, 900);
		const screen = await render(Harness, { width: "1440px", resizable: true, persist: "md-test" });
		const handle = screen.getByRole("separator", { name: "Resize list" }).element();
		(handle as HTMLElement).focus();
		await userEvent.keyboard("{Shift>}{ArrowRight}{/Shift}");
		const px = box(".ca-md__master").width;
		expect(px).toBe(408);
		expect(Number(text("resized"))).toBe(408);
		expect(JSON.parse(localStorage.getItem("md-test") ?? "null")).toBe(408);
		screen.unmount();
		await render(Harness, { width: "1440px", resizable: true, persist: "md-test" });
		expect(box(".ca-md__master").width).toBe(408);
	});
});
