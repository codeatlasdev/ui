import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import Steps from "../../../../../../site/src/demos/layout/wizard-form/Steps.svelte";
import source from "../../../../../../site/src/demos/layout/wizard-form/Steps.svelte?raw";
import { VIEWPORTS } from "../../../../tests/viewports";

// #1415: the stepped form is a recipe (docs: layout/wizard-form), not a component. Its demo is the
// recipe's code, so these tests are the recipe's contract: one cell, focus on the title, no-JS CSS.

async function fillAccount(screen: Awaited<ReturnType<typeof render>>) {
	await screen.getByRole("textbox", { name: /Full name/ }).fill("Ana Lima");
	await screen.getByRole("textbox", { name: /Email/ }).fill("ana@example.com");
}

describe("Stepped form recipe (#1415)", () => {
	it("keeps the card the same height on every step", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Steps);
		const form = screen.container.querySelector("form") as HTMLFormElement;
		const sections = [...form.querySelectorAll<HTMLElement>(".step")];
		// The steps differ in content: the check below is meaningless if they were already equal.
		const content = sections.map((s) => s.querySelector<HTMLElement>(".fields")?.offsetHeight ?? 0);
		expect(new Set(content).size).toBeGreaterThan(1);
		// One grid cell: every step has the same box, so the tallest one sets the height for all.
		const boxes = sections.map((s) => s.getBoundingClientRect());
		expect(boxes.every((b) => b.top === boxes[0].top && b.height === boxes[0].height)).toBe(true);

		const heights = [form.getBoundingClientRect().height];
		await fillAccount(screen);
		await screen.getByRole("button", { name: "Next" }).click();
		await expect.element(screen.getByRole("heading", { name: "Workspace" })).toBeVisible();
		heights.push(form.getBoundingClientRect().height);
		await screen.getByRole("textbox", { name: /Workspace name/ }).fill("Acme");
		await screen.getByRole("textbox", { name: /Address/ }).fill("acme");
		await screen.getByRole("button", { name: "Next" }).click();
		await expect.element(screen.getByRole("heading", { name: "Review" })).toBeVisible();
		heights.push(form.getBoundingClientRect().height);
		expect(heights.every((h) => Math.abs(h - heights[0]) < 0.5)).toBe(true);
	});

	it("shows one step at a time: the others are out of the accessibility tree", async () => {
		const screen = await render(Steps);
		await expect.element(screen.getByRole("heading", { name: "Account" })).toBeVisible();
		await expect
			.element(screen.getByRole("heading", { name: "Workspace" }))
			.not.toBeInTheDocument();
		await expect.element(screen.getByRole("heading", { name: "Review" })).not.toBeInTheDocument();
		await expect
			.element(screen.getByRole("textbox", { name: /Workspace name/ }))
			.not.toBeInTheDocument();
	});

	it("moves focus to the step title on Next and on Back", async () => {
		const screen = await render(Steps);
		await fillAccount(screen);
		await screen.getByRole("button", { name: "Next" }).click();
		await expect.element(screen.getByRole("heading", { name: "Workspace" })).toHaveFocus();
		await screen.getByRole("button", { name: "Back" }).click();
		await expect.element(screen.getByRole("heading", { name: "Account" })).toHaveFocus();
	});

	it("moves focus to the title when the progress bubbles change the step", async () => {
		const screen = await render(Steps);
		await fillAccount(screen);
		await screen.getByRole("button", { name: "Step 2: Workspace" }).click();
		await expect.element(screen.getByRole("heading", { name: "Workspace" })).toHaveFocus();
		await screen.getByRole("button", { name: /Step 1: Account/ }).click();
		await expect.element(screen.getByRole("heading", { name: "Account" })).toHaveFocus();
	});

	it("does not leave a step with an invalid field, from Next or from a later bubble", async () => {
		const screen = await render(Steps);
		await screen.getByRole("button", { name: "Next" }).click();
		await expect.element(screen.getByRole("heading", { name: "Account" })).toBeVisible();
		await expect.element(screen.getByRole("textbox", { name: /Full name/ })).toHaveFocus();
		await screen.getByRole("button", { name: "Step 3: Review" }).click();
		await expect.element(screen.getByRole("heading", { name: "Account" })).toBeVisible();
	});

	it("shows every step under its title when scripting is off, through the stylesheet's own rule", async () => {
		// Chromium cannot emulate `scripting: none` (Playwright's emulateMedia has no such feature, and
		// the setting is not reachable from the page), so the test reads the component's
		// `@media (scripting: none)` rule from the live stylesheet, requires it to exist, and applies
		// its declarations unconditionally: what the rule does is measured, only the query is assumed.
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Steps);
		const rules: string[] = [];
		for (const sheet of document.styleSheets) {
			for (const rule of sheet.cssRules) {
				if (
					rule instanceof CSSMediaRule &&
					rule.conditionText.replace(/\s/g, "") === "(scripting:none)"
				) {
					rules.push(...[...rule.cssRules].map((r) => r.cssText));
				}
			}
		}
		expect(rules.length).toBeGreaterThan(0);

		const form = screen.container.querySelector("form") as HTMLFormElement;
		const sections = [...form.querySelectorAll<HTMLElement>(".step")];
		const visible = (el: Element) => getComputedStyle(el).visibility === "visible";
		expect(sections.filter(visible)).toHaveLength(1);

		const style = document.createElement("style");
		style.textContent = rules.join("\n");
		document.head.append(style);
		try {
			expect(sections.every(visible)).toBe(true);
			const titles = sections.map((s) => s.querySelector("h2") as HTMLElement);
			expect(titles.map((t) => t.textContent)).toEqual(["Account", "Workspace", "Review"]);
			// In the page flow, one under the other, not stacked in one cell.
			const tops = sections.map((s) => s.getBoundingClientRect().top);
			expect(tops[0] < tops[1] && tops[1] < tops[2]).toBe(true);
			// Controls that need a script are gone, the real submit is there.
			const submit = form.querySelector<HTMLElement>(".submit") as HTMLElement;
			expect(submit.checkVisibility()).toBe(true);
			for (const el of form.querySelectorAll<HTMLElement>(".js-only")) {
				expect(el.checkVisibility()).toBe(false);
			}
		} finally {
			style.remove();
		}
	});

	it("has no <noscript> anywhere: that path differs between a load and a client navigation", async () => {
		const screen = await render(Steps);
		expect(source).not.toMatch(/<noscript/i);
		expect(source).not.toMatch(/\{@html/);
		expect(screen.container.querySelector("noscript")).toBeNull();
	});
});
