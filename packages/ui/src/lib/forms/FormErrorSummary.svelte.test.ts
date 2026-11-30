import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import { setLocale } from "../i18n/state.svelte";
import Harness from "./FormErrorSummary.test.svelte";

// #835: a required field far down a long form blocked the save in silence. A failed submit now
// either lists every problem at the top (and takes focus there) or goes straight to the first one.
const inView = (el: Element, box: Element) => {
	const r = el.getBoundingClientRect();
	const b = box.getBoundingClientRect();
	return r.top >= b.top - 1 && r.bottom <= b.bottom + 1;
};

const summaryText = () => document.querySelector(".ca-form-errors .ca-alert")?.textContent ?? "";

afterEach(() => setLocale("en"));

describe("FormErrorSummary (#835)", () => {
	it("renders nothing while the form is valid", async () => {
		const screen = await render(Harness);
		expect(screen.container.querySelector(".ca-form-errors")).toBeNull();
	});

	it("a failed submit lists each problem and takes focus", async () => {
		const screen = await render(Harness);
		await screen.getByRole("button", { name: "Save" }).click();
		await expect.poll(summaryText).toContain("Fix 2 fields to continue");
		await expect.poll(() => document.activeElement?.classList.contains("ca-alert")).toBe(true);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("each link focuses its field, by id or by name, scrolled into view", async () => {
		const screen = await render(Harness);
		await screen.getByRole("button", { name: "Save" }).click();
		const scroller = screen.getByTestId("scroller").element();
		await page.getByRole("link", { name: "Enter the city" }).click();
		const city = page.getByRole("textbox", { name: "City" }).element();
		await expect.poll(() => document.activeElement).toBe(city);
		await expect.poll(() => inView(city, scroller)).toBe(true);
		await page.getByRole("link", { name: "Enter the name" }).click();
		await expect.poll(() => document.activeElement?.id).toBe("name");
	});

	it("the heading follows the locale", async () => {
		setLocale("pt-BR");
		const screen = await render(Harness);
		await screen.getByRole("button", { name: "Save" }).click();
		await expect.poll(summaryText).toContain("Corrija 2 campos para continuar");
	});
});

describe("focusInvalid (#835)", () => {
	it("scrolls the nested container to the first invalid field and focuses it", async () => {
		const screen = await render(Harness, { mode: "first" });
		const scroller = screen.getByTestId("scroller").element();
		await page.getByRole("textbox", { name: "Name" }).fill("Ana");
		scroller.scrollTop = 0;
		await screen.getByRole("button", { name: "Save" }).click();
		const city = page.getByRole("textbox", { name: "City" }).element();
		await expect.poll(() => document.activeElement).toBe(city);
		await expect.poll(() => inView(city, scroller)).toBe(true);
	});
});
