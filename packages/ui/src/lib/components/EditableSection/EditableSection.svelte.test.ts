import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { VIEWPORTS } from "../../../../tests/viewports";
import Harness from "./EditableSection.test.svelte";

const live = () =>
	[...document.querySelectorAll("[data-ca-announcer]")].map((e) => e.textContent).join("|");

describe("EditableSection (#1077)", () => {
	it("reads as a dl of the filled fields, with no inputs and one Edit button", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness);
		expect(document.querySelectorAll("input, textarea").length).toBe(0);
		const terms = [...document.querySelectorAll("dl dt")].map((e) => e.textContent?.trim());
		expect(terms).toEqual(["Name", "Phone"]);
		await expect.element(screen.getByRole("button", { name: "Edit Contact" })).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("a section with nothing filled says so and offers Fill in", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { values: { name: "", email: "", phone: "" } });
		await expect.element(screen.getByText("Nothing filled in yet")).toBeVisible();
		await expect.element(screen.getByRole("button", { name: "Fill in Contact" })).toBeVisible();
		expect(document.querySelectorAll("dl").length).toBe(0);
	});

	it("Edit opens every field, shows the Editing mode and focuses the first one", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness);
		await screen.getByRole("button", { name: "Edit Contact" }).click();
		expect(document.querySelectorAll("input").length).toBe(3);
		await expect.element(screen.getByRole("textbox", { name: "Name" })).toHaveFocus();
		await expect.element(screen.getByText("Editing")).toBeVisible();
		await expect.element(screen.getByRole("button", { name: "Save" })).toBeDisabled();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("Esc goes back to reading without calling onsave and focuses Edit", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const saves: Record<string, unknown>[] = [];
		const screen = await render(Harness, { saves });
		await screen.getByRole("button", { name: "Edit Contact" }).click();
		await screen.getByRole("textbox", { name: "Name" }).fill("Zed");
		await userEvent.keyboard("{Escape}");
		await expect.poll(() => document.querySelectorAll("input").length).toBe(0);
		expect(saves).toEqual([]);
		await expect.element(screen.getByText("Ana")).toBeVisible();
		await expect.element(screen.getByRole("button", { name: "Edit Contact" })).toHaveFocus();
	});

	it("Ctrl+Enter saves once with only the fields that changed", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const saves: Record<string, unknown>[] = [];
		const screen = await render(Harness, { saves });
		await screen.getByRole("button", { name: "Edit Contact" }).click();
		await screen.getByRole("textbox", { name: "Email" }).fill("a@b.c");
		await userEvent.keyboard("{Control>}{Enter}{/Control}");
		await expect.poll(() => saves).toEqual([{ email: "a@b.c" }]);
		await expect.poll(() => document.querySelectorAll("input").length).toBe(0);
		await expect.poll(live).toContain("Saved");
		await expect.element(screen.getByText("a@b.c")).toBeVisible();
	});

	it("a refused save (false or a throw) keeps the draft and says so", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		for (const result of [false, "throw"] as const) {
			const saves: Record<string, unknown>[] = [];
			const screen = await render(Harness, { saves, result });
			await screen.getByRole("button", { name: "Edit Contact" }).click();
			await screen.getByRole("textbox", { name: "Name" }).fill("Zed");
			await screen.getByRole("button", { name: "Save" }).click();
			await expect.poll(() => saves.length).toBe(1);
			await expect.element(screen.getByText(/Could not save/)).toHaveAttribute("role", "alert");
			await expect.element(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Zed");
			expect(await checkA11y(screen.container)).toHaveNoViolations();
			await screen.unmount();
		}
	});

	it("dirty is true only while editing and different from the data", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness);
		const dirty = screen.getByTestId("dirty");
		await expect.element(dirty).toHaveTextContent("false");
		await screen.getByRole("button", { name: "Edit Contact" }).click();
		await expect.element(dirty).toHaveTextContent("false");
		await screen.getByRole("textbox", { name: "Name" }).fill("Zed");
		await expect.element(dirty).toHaveTextContent("true");
		await screen.getByRole("textbox", { name: "Name" }).fill("Ana");
		await expect.element(dirty).toHaveTextContent("false");
		await screen.getByRole("textbox", { name: "Name" }).fill("Zed");
		await userEvent.keyboard("{Escape}");
		await expect.element(dirty).toHaveTextContent("false");
	});

	it("new data from the API does not rewrite a draft in progress", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness);
		await screen.getByRole("button", { name: "Edit Contact" }).click();
		await screen.getByRole("textbox", { name: "Name" }).fill("Zed");
		await screen.getByRole("button", { name: "Refresh" }).click();
		await expect.element(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Zed");
	});

	it("Ctrl+Enter and Esc outside the section do nothing", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const saves: Record<string, unknown>[] = [];
		const screen = await render(Harness, { saves });
		await screen.getByRole("button", { name: "Edit Contact" }).click();
		await screen.getByRole("textbox", { name: "Name" }).fill("Zed");
		await screen.getByRole("button", { name: "Refresh" }).click();
		await userEvent.keyboard("{Control>}{Enter}{/Control}");
		await userEvent.keyboard("{Escape}");
		expect(saves).toEqual([]);
		expect(document.querySelectorAll("input").length).toBe(3);
	});

	it("eight fields cost one click, seven Tabs and Ctrl+Enter", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const saves: Record<string, unknown>[] = [];
		const big = Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`f${i}`, `v${i}`]));
		const screen = await render(Harness, { saves, values: big });
		await screen.getByRole("button", { name: "Edit Contact" }).click();
		for (let i = 0; i < 7; i++) await userEvent.keyboard("{Tab}");
		await expect.element(screen.getByRole("textbox", { name: "F7" })).toHaveFocus();
		await userEvent.keyboard("{End}x{Control>}{Enter}{/Control}");
		await expect.poll(() => saves).toEqual([{ f7: "v7x" }]);
	});

	it("Save is disabled while the request runs, so a second press does not repeat it", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const saves: Record<string, unknown>[] = [];
		const gate: { release?: () => void } = {};
		const screen = await render(Harness, { saves, gate });
		await screen.getByRole("button", { name: "Edit Contact" }).click();
		await screen.getByRole("textbox", { name: "Name" }).fill("Zed");
		await userEvent.keyboard("{Control>}{Enter}{/Control}");
		await userEvent.keyboard("{Control>}{Enter}{/Control}");
		await expect.poll(() => saves.length).toBe(1);
		gate.release?.();
		await expect.poll(() => document.querySelectorAll("input").length).toBe(0);
		expect(saves.length).toBe(1);
	});

	it("leaving with unsaved changes asks once; Keep editing refocuses the first field", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness);
		await screen.getByRole("button", { name: "Leave" }).click();
		await expect.element(screen.getByTestId("left")).toHaveTextContent("true");
		await screen.unmount();
		const again = await render(Harness);
		await again.getByRole("button", { name: "Edit Contact" }).click();
		await again.getByRole("textbox", { name: "Name" }).fill("Zed");
		await again.getByRole("button", { name: "Leave" }).click();
		await expect
			.element(again.getByRole("alertdialog", { name: "Discard unsaved changes?" }))
			.toBeVisible();
		expect(await checkA11y(document.body)).toHaveNoViolations();
		await again.getByRole("button", { name: "Keep editing" }).click();
		await expect.element(again.getByTestId("left")).toHaveTextContent("false");
		await expect.element(again.getByRole("textbox", { name: "Name" })).toHaveFocus();
		await expect.poll(() => document.querySelectorAll("[role=alertdialog]").length).toBe(0);
		await again.getByRole("button", { name: "Leave" }).click();
		await again.getByRole("button", { name: "Discard" }).click();
		await expect.element(again.getByTestId("left")).toHaveTextContent("true");
	});

	it("beforeunload is blocked only while dirty", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness);
		const fire = () => {
			const e = new Event("beforeunload", { cancelable: true });
			window.dispatchEvent(e);
			return e.defaultPrevented;
		};
		expect(fire()).toBe(false);
		await screen.getByRole("button", { name: "Edit Contact" }).click();
		expect(fire()).toBe(false);
		await screen.getByRole("textbox", { name: "Name" }).fill("Zed");
		await expect.poll(fire).toBe(true);
		await userEvent.keyboard("{Escape}");
		await expect.poll(fire).toBe(false);
	});
});
