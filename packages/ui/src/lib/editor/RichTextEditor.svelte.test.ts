import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import { VIEWPORTS } from "../../../tests/viewports";
import Harness from "./RichTextEditor.test.svelte";

/** The keyboard highlight of an option (#1671): a fill in `--ca-focus-ring`, the label in `--ca-focus-ring-contrast`. */
const ringColors = () => {
	const probe = document.createElement("i");
	document.body.append(probe);
	probe.style.backgroundColor = "var(--ca-focus-ring)";
	const fill = getComputedStyle(probe).backgroundColor;
	probe.style.backgroundColor = "var(--ca-focus-ring-contrast)";
	const text = getComputedStyle(probe).backgroundColor;
	probe.remove();
	return { fill, text };
};

// #1134: the template editor. `{{` opens the variable list; a variable is one token; the output keeps it.
/** `{{` is how the keyboard helper writes one `{`: four typed make the two braces that open the list. */
const OPEN = "{{{{";
const live = () =>
	[...document.querySelectorAll("[data-ca-announcer]")].map((e) => e.textContent).join("|");
const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));
const ready = async (screen: Awaited<ReturnType<typeof render>>) => {
	const box = screen.getByRole("textbox", { name: "Message" });
	await expect
		.poll(() => (box.element() as HTMLElement).getAttribute("contenteditable"))
		.toBe("true");
	return box;
};
const value = (screen: Awaited<ReturnType<typeof render>>) =>
	screen.getByTestId("value").element().textContent;

describe("RichTextEditor (#1134)", () => {
	it("typing {{ opens the list of variables, and the list narrows as you type", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness);
		const box = await ready(screen);
		await box.click();
		await userEvent.keyboard(`Hi ${OPEN}`);
		const list = screen.getByRole("listbox", { name: "Variables you can insert" });
		await expect.element(list).toBeInTheDocument();
		await expect.element(list.getByRole("option")).toHaveLength(3);
		await userEvent.keyboard("tot");
		await expect.element(list.getByRole("option")).toHaveLength(1);
		await expect.element(list.getByRole("option", { name: /Order total/ })).toBeInTheDocument();
		await expect.poll(live).toContain("1 variable available");
	});

	it("Enter inserts the highlighted variable as one token and the saved text keeps it", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const changes: string[] = [];
		const screen = await render(Harness, { changes });
		const box = await ready(screen);
		await box.click();
		await userEvent.keyboard(`Hi ${OPEN}`);
		await userEvent.keyboard("{ArrowDown}");
		await userEvent.keyboard("{Enter}");
		await userEvent.keyboard("!");
		await expect.poll(() => value(screen)).toBe("Hi {{order.total}}!");
		expect(box.element().querySelectorAll(".ca-rte__variable").length).toBe(1);
		expect(box.element().querySelector(".ca-rte__variable")?.textContent).toBe("Order total");
		expect(changes.at(-1)).toBe("Hi {{order.total}}!");
		await expect.element(screen.getByRole("listbox")).not.toBeInTheDocument();
	});

	it("Backspace deletes the whole token at once", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { value: "Hi {{first_name}}" });
		const box = await ready(screen);
		await expect.poll(() => box.element().querySelectorAll(".ca-rte__variable").length).toBe(1);
		await box.click();
		await userEvent.keyboard("{Control>}{End}{/Control}");
		await userEvent.keyboard("{Backspace}");
		await expect.poll(() => value(screen)).toBe("Hi ");
		expect(box.element().querySelectorAll(".ca-rte__variable").length).toBe(0);
	});

	it("a variable that is not in the list is not offered and cannot be inserted", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness);
		const box = await ready(screen);
		await box.click();
		await userEvent.keyboard(`${OPEN}coupon`);
		await expect.element(screen.getByText("No variable matches.")).toBeInTheDocument();
		await userEvent.keyboard("{Enter}");
		await frame();
		expect(box.element().querySelectorAll(".ca-rte__variable").length).toBe(0);
		expect(value(screen)).toContain("{{coupon");
	});

	it("Escape closes the list and keeps what was typed", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness);
		const box = await ready(screen);
		await box.click();
		await userEvent.keyboard(OPEN);
		await expect.element(screen.getByRole("listbox")).toBeInTheDocument();
		await userEvent.keyboard("{Escape}");
		await expect.element(screen.getByRole("listbox")).not.toBeInTheDocument();
		expect(value(screen)).toBe("{{");
	});

	it("the Insert variable menu inserts at the caret", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness);
		const box = await ready(screen);
		await box.click();
		await userEvent.keyboard("Code: ");
		await screen.getByRole("button", { name: "Insert variable" }).click();
		await screen.getByRole("menuitem", { name: "Pickup code" }).click();
		await expect.poll(() => value(screen)).toBe("Code: {{pickup_code}}");
	});

	it("a saved text with variables, bold and italic loads as tokens and marks, and saves back the same", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const src = "**Hi {{first_name}}**\n*Your total: {{order.total}}*";
		const screen = await render(Harness, { value: src });
		const box = await ready(screen);
		await expect.poll(() => box.element().querySelectorAll(".ca-rte__variable").length).toBe(2);
		expect(box.element().querySelectorAll("p").length).toBe(2);
		await box.click();
		await userEvent.keyboard("{Control>}{End}{/Control}.");
		await expect
			.poll(() => value(screen))
			.toBe("**Hi {{first_name}}**\n*Your total: {{order.total}}.*");
	});

	it("the toolbar makes the selection bold and shows it pressed", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness);
		const box = await ready(screen);
		await box.click();
		await userEvent.keyboard("word");
		await userEvent.keyboard("{Shift>}{Home}{/Shift}");
		await screen.getByRole("button", { name: "Bold" }).click();
		await expect.poll(() => value(screen)).toBe("**word**");
		await expect
			.element(screen.getByRole("button", { name: "Bold" }))
			.toHaveAttribute("aria-pressed", "true");
	});

	it("a value set from outside replaces the text", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { value: "one" });
		const box = await ready(screen);
		await expect.poll(() => box.element().textContent).toBe("one");
		await screen.rerender({ value: "two {{first_name}}" });
		await expect.poll(() => box.element().textContent).toBe("two First name");
	});

	it("without the engine it says what to install", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, {
			engine: () => Promise.reject(new Error("Cannot find package")),
		});
		await expect
			.poll(() => screen.getByRole("alert").element().textContent)
			.toContain("The editor needs lexical, @lexical/rich-text, @lexical/history");
	});

	it("has no accessibility violations: idle, with the list open, disabled", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { value: "Hi {{first_name}}" });
		const box = await ready(screen);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		await box.click();
		await userEvent.keyboard(`{Control>}{End}{/Control} ${OPEN}`);
		await expect.element(screen.getByRole("listbox")).toBeInTheDocument();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		const off = await render(Harness, { disabled: true });
		expect(await checkA11y(off.container)).toHaveNoViolations();
	});

	it("keyboard: the active variable is the solid highlight", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness);
		const box = await ready(screen);
		await box.click();
		await userEvent.keyboard(OPEN);
		await expect.poll(() => document.querySelector('[role="option"][data-active]')).not.toBeNull();
		const active = document.querySelector('[role="option"][data-active]') as HTMLElement;
		const { fill, text } = ringColors();
		await expect.poll(() => getComputedStyle(active).backgroundColor).toBe(fill);
		expect(getComputedStyle(active).color).toBe(text);
	});
});
