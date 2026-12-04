import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import { resetMedia } from "../../../tests/media";
import { touchTarget } from "../../../tests/touch-target";
import { clearDrafts, type StepDef, type StepForm } from "./index.js";
import StepWizard from "./StepWizard.test.svelte";

const PORTAL = { rules: { region: { enabled: false } } };
const twelve = Array.from({ length: 12 }, (_, i) => ({
	value: `o${i + 1}`,
	label: `Option ${i + 1}`,
}));
const text = (id: string, label: string, extra: Partial<StepDef> = {}): StepDef => ({
	id,
	label,
	kind: "text",
	...extra,
});
const choice = (id: string, label: string, extra: Partial<StepDef> = {}): StepDef => ({
	id,
	label,
	kind: "choice",
	options: twelve,
	...extra,
});

async function setup(options: import("./step-form.svelte.js").StepFormOptions) {
	let form!: StepForm;
	const screen = await render(StepWizard, { options, onform: (f: StepForm) => (form = f) });
	return { screen, form };
}

afterEach(async () => {
	localStorage.clear();
	vi.useRealTimers();
	await resetMedia();
});

describe("StepWizard questions #1119", () => {
	it("names the field by its question and links the message with aria-invalid", async () => {
		const { screen } = await setup({ steps: [text("name", "What is your name?")] });
		const field = screen.getByRole("textbox", { name: "What is your name?" });
		await expect.element(field).toBeVisible();
		await expect.element(field).not.toHaveAttribute("aria-invalid");
		await screen.getByRole("button", { name: "Continue" }).click();
		await expect.element(field).toHaveAttribute("aria-invalid", "true");
		const alert = screen.getByRole("alert");
		await expect.element(alert).toHaveTextContent("Fill in this field");
		const id = alert.element().id;
		expect(field.element().getAttribute("aria-describedby")).toContain(id);
		expect(await checkA11y(document.body, PORTAL)).toHaveNoViolations();
		await field.fill("Ana");
		await expect.element(screen.getByRole("alert")).not.toBeInTheDocument();
	});

	it("keeps Continue enabled and says what is missing", async () => {
		const { screen } = await setup({ steps: [text("a", "A"), text("b", "B")] });
		const next = screen.getByRole("button", { name: "Continue" });
		await expect.element(next).toBeEnabled();
		await next.click();
		await expect.element(screen.getByText("Fill in this field")).toBeVisible();
		await expect.element(screen.getByRole("heading", { name: "A" })).toBeVisible();
	});

	it("Enter continues a one-line field; in a text area Ctrl+Enter does and Enter breaks the line", async () => {
		const { screen } = await setup({
			steps: [
				text("a", "First"),
				{ id: "b", label: "Second", kind: "textarea" },
				text("c", "Third"),
			],
		});
		await screen.getByRole("textbox", { name: "First" }).fill("x");
		await userEvent.keyboard("{Enter}");
		const area = screen.getByRole("textbox", { name: "Second" });
		await expect.element(area).toHaveFocus();
		await userEvent.keyboard("one{Enter}two");
		await expect.element(area).toHaveValue("one\ntwo");
		await expect.element(screen.getByRole("heading", { name: "Second" })).toBeVisible();
		await userEvent.keyboard("{Control>}{Enter}{/Control}");
		await expect.element(screen.getByRole("textbox", { name: "Third" })).toBeVisible();
	});

	it("Backspace and Escape never leave the step", async () => {
		const { screen } = await setup({ steps: [text("a", "First"), text("b", "Second")] });
		await screen.getByRole("textbox", { name: "First" }).fill("x");
		await userEvent.keyboard("{Enter}");
		await expect.element(screen.getByRole("textbox", { name: "Second" })).toHaveFocus();
		await userEvent.keyboard("{Backspace}{Escape}");
		await expect.element(screen.getByRole("heading", { name: "Second" })).toBeVisible();
	});

	it("an answer of 5 or an object with a label is an answer", async () => {
		const { screen, form } = await setup({
			steps: [
				text("n", "Number"),
				{ id: "p", label: "Person", kind: "search", search: async () => [] },
			],
			initialValues: { n: 5, p: { value: "1", label: "X" } },
		});
		await screen.getByRole("button", { name: "Continue" }).click();
		await expect.element(screen.getByRole("heading", { name: "Person" })).toBeVisible();
		await screen.getByRole("button", { name: "Continue" }).click();
		await expect
			.element(screen.getByRole("heading", { name: "Review your answers" }))
			.toBeVisible();
		expect(form.isReviewing).toBe(true);
	});

	it("masks the date and time and refuses an impossible one", async () => {
		const { screen } = await setup({
			steps: [
				{ id: "d", label: "Day", kind: "date" },
				{ id: "t", label: "Hour", kind: "time" },
			],
		});
		const day = screen.getByRole("textbox", { name: "Day" });
		await day.fill("31022026");
		await expect.element(day).toHaveValue("31/02/2026");
		await screen.getByRole("button", { name: "Continue" }).click();
		await expect.element(screen.getByRole("alert")).toHaveTextContent("Invalid date");
		await day.fill("28022026");
		await screen.getByRole("button", { name: "Continue" }).click();
		const hour = screen.getByRole("textbox", { name: "Hour" });
		await hour.fill("9999");
		await expect.element(hour).toHaveValue("99:99");
		await screen.getByRole("button", { name: "Continue" }).click();
		await expect.element(screen.getByRole("alert")).toHaveTextContent("Invalid time");
		await expect.element(hour).toHaveAttribute("placeholder", "HH:MM");
	});

	it("a decimal step takes a pt-BR comma and is not a spinner", async () => {
		const { screen, form } = await setup({ steps: [{ id: "w", label: "Weight", kind: "number" }] });
		const field = screen.getByRole("textbox", { name: "Weight" });
		await expect.element(field).toHaveAttribute("inputmode", "decimal");
		await field.fill("1,5kg");
		await expect.element(field).toHaveValue("1,5");
		await screen.getByRole("button", { name: "Continue" }).click();
		expect(form.isReviewing).toBe(true);
		expect(form.values.w).toBe("1,5");
	});
});

describe("StepWizard choices #1119", () => {
	const three = { steps: [choice("a", "Pick A"), choice("b", "Pick B"), choice("c", "Pick C")] };

	it("the filter of one step does not leak into the next", async () => {
		const { screen } = await setup(three);
		const filterA = screen.getByRole("combobox", { name: "Filter options" });
		await expect.element(filterA).toHaveFocus();
		await filterA.fill("12");
		await userEvent.keyboard("{Enter}");
		await expect.element(screen.getByRole("heading", { name: "Pick B" })).toBeVisible();
		await expect
			.poll(
				() =>
					(screen.getByRole("combobox", { name: "Filter options" }).element() as HTMLInputElement)
						.value
			)
			.toBe("");
		await expect
			.element(screen.getByRole("option", { name: /Option 1$/ }))
			.toHaveAttribute("data-highlighted");
	});

	it("1-9 choose that position and go on while the filter is empty; with a filter a digit is text", async () => {
		const { screen, form } = await setup(three);
		await expect.element(screen.getByRole("combobox", { name: "Filter options" })).toHaveFocus();
		await userEvent.keyboard("3");
		expect(form.values.a).toBe("o3");
		await expect.element(screen.getByRole("heading", { name: "Pick B" })).toBeVisible();
		const filter = screen.getByRole("combobox", { name: "Filter options" });
		await expect.element(filter).toHaveFocus();
		await userEvent.keyboard("op3");
		await expect.element(filter).toHaveValue("op3");
		expect(form.values.b).toBe("");
	});

	it("shows 8, then more on request, and says when nothing matches", async () => {
		const { screen } = await setup({ steps: [choice("a", "Pick A")] });
		await expect.poll(() => document.querySelectorAll('[role="option"]').length).toBe(8);
		await screen.getByRole("button", { name: "Show more (4 left)" }).click();
		await expect.poll(() => document.querySelectorAll('[role="option"]').length).toBe(12);
		await screen.getByRole("combobox", { name: "Filter options" }).fill("zzz");
		await expect.element(screen.getByText("No results for “zzz”")).toBeVisible();
		expect(await checkA11y(document.body, PORTAL)).toHaveNoViolations();
	});

	it("arrows wrap, and an unavailable option is never focused or picked", async () => {
		const options = [
			{ value: "a", label: "Alpha" },
			{ value: "b", label: "Bravo", unavailable: true },
			{ value: "c", label: "Charlie" },
		];
		const { screen, form } = await setup({
			steps: [{ id: "x", label: "Letter", kind: "choice", options }],
		});
		const list = screen.getByRole("listbox");
		list.element().focus();
		await userEvent.keyboard("{ArrowDown}");
		await expect
			.element(screen.getByRole("option", { name: /Charlie/ }))
			.toHaveAttribute("data-highlighted");
		await userEvent.keyboard("{ArrowDown}");
		await expect
			.element(screen.getByRole("option", { name: /Alpha/ }))
			.toHaveAttribute("data-highlighted");
		await userEvent.keyboard("2");
		expect(form.values.x).toBe("");
		await screen.getByRole("option", { name: /Bravo/ }).click({ force: true });
		expect(form.values.x).toBe("");
		await expect
			.element(screen.getByRole("option", { name: /Bravo/ }))
			.toHaveAttribute("aria-disabled", "true");
		await userEvent.keyboard("{Enter}");
		expect(form.values.x).toBe("a");
	});
});

describe("StepWizard flow #1119", () => {
	const four = () => ({
		steps: [text("a", "One"), text("b", "Two"), text("c", "Three"), text("d", "Four")],
	});
	async function toStepThree(screen: Awaited<ReturnType<typeof setup>>["screen"]) {
		for (const name of ["One", "Two"]) {
			await screen.getByRole("textbox", { name }).fill("v");
			await userEvent.keyboard("{Enter}");
		}
		await expect.element(screen.getByRole("heading", { name: "Three" })).toBeVisible();
	}

	it("tapping an earlier chip and continuing returns to where you were, not to the review", async () => {
		const { screen } = await setup(four());
		await toStepThree(screen);
		await screen.getByRole("button", { name: /^One: v/ }).click();
		await expect.element(screen.getByRole("textbox", { name: "One" })).toHaveValue("v");
		await screen.getByRole("button", { name: "Continue" }).click();
		await expect.element(screen.getByRole("heading", { name: "Three" })).toBeVisible();
	});

	it("from the review Change then Continue returns to the review; a digit opens that step", async () => {
		const { screen, form } = await setup(four());
		for (const name of ["One", "Two", "Three", "Four"]) {
			await screen.getByRole("textbox", { name }).fill(name.toLowerCase());
			await userEvent.keyboard("{Enter}");
		}
		const review = screen.getByRole("heading", { name: "Review your answers" });
		await expect.element(review).toBeVisible();
		await expect.element(screen.getByText("three", { exact: true })).toBeVisible();
		await userEvent.keyboard("2");
		await expect.element(screen.getByRole("textbox", { name: "Two" })).toBeVisible();
		await screen.getByRole("button", { name: "Continue" }).click();
		await expect.element(review).toBeVisible();
		await screen.getByRole("button", { name: "Change 3, Three" }).click();
		await expect.element(screen.getByRole("textbox", { name: "Three" })).toBeVisible();
		expect(form.isReviewing).toBe(false);
		expect(await checkA11y(document.body, PORTAL)).toHaveNoViolations();
	});

	it("shows — for an optional step left empty", async () => {
		const { screen } = await setup({
			steps: [text("a", "One"), text("b", "Two", { required: false })],
		});
		await screen.getByRole("textbox", { name: "One" }).fill("x");
		await userEvent.keyboard("{Enter}");
		await screen.getByRole("button", { name: "Continue" }).click();
		await expect.element(screen.getByText("—")).toBeVisible();
	});

	it("revalidates on the review and opens the step with the problem", async () => {
		const { screen, form } = await setup({
			steps: [
				text("a", "One"),
				text("b", "Two", { validate: (v) => (v === "bad" ? "Not that one" : undefined) }),
			],
		});
		await screen.getByRole("textbox", { name: "One" }).fill("x");
		await userEvent.keyboard("{Enter}");
		await screen.getByRole("textbox", { name: "Two" }).fill("good");
		await userEvent.keyboard("{Enter}");
		form.setValue("b", "bad");
		await screen.getByRole("button", { name: "Send" }).click();
		await expect.element(screen.getByRole("textbox", { name: "Two" })).toBeVisible();
		await expect.element(screen.getByRole("alert")).toHaveTextContent("Not that one");
	});

	it("two Enters on the review with a slow onsubmit send once", async () => {
		const gate = Promise.withResolvers<void>();
		const send = vi.fn(() => gate.promise);
		const { screen, form } = await setup({ steps: [text("a", "One")], onsubmit: send });
		await screen.getByRole("textbox", { name: "One" }).fill("x");
		await userEvent.keyboard("{Enter}");
		await expect.element(screen.getByRole("region", { name: "Review your answers" })).toHaveFocus();
		await userEvent.keyboard("{Enter}{Enter}");
		await expect.poll(() => form.submitting).toBe(true);
		expect(send).toHaveBeenCalledTimes(1);
		gate.resolve();
		await expect.poll(() => form.submitting).toBe(false);
		expect(send).toHaveBeenCalledTimes(1);
	});

	it("a Continue at 360x640 stays on screen with a long step", async () => {
		await page.viewport(360, 640);
		const { screen } = await setup({
			steps: [
				{
					id: "a",
					label: "Tell us everything about it",
					kind: "textarea",
					hint: "Long ".repeat(80),
				},
			],
		});
		await screen.getByRole("textbox").fill("x\n".repeat(60));
		const bottom = (
			screen.getByRole("button", { name: "Continue" }).element() as HTMLElement
		).getBoundingClientRect().bottom;
		expect(bottom).toBeLessThanOrEqual(640);
		const h = (
			screen.getByRole("button", { name: "Continue" }).element() as HTMLElement
		).getBoundingClientRect().height;
		expect(h).toBeGreaterThanOrEqual(touchTarget());
	});
});

describe("StepWizard draft #1119", () => {
	const persist = (scope: string, ttlDays?: number) => ({ key: "order", scope, ttlDays });
	const steps = () => [text("a", "One"), text("b", "Two")];

	it("a draft saved for u1 is not shown to u2, and clearDrafts removes only u1's", async () => {
		const first = await setup({ steps: steps(), persist: persist("u1") });
		await first.screen.getByRole("textbox", { name: "One" }).fill("secret");
		await userEvent.keyboard("{Enter}");
		expect(Object.keys(localStorage).filter((k) => k.includes(":u1:"))).toHaveLength(1);
		first.screen.unmount();

		const other = await setup({ steps: steps(), persist: persist("u2") });
		await expect.element(other.screen.getByRole("textbox", { name: "One" })).toHaveValue("");
		await other.screen.getByRole("textbox", { name: "One" }).fill("mine");
		await userEvent.keyboard("{Enter}");
		other.screen.unmount();

		const back = await setup({ steps: steps(), persist: persist("u1") });
		await expect.element(back.screen.getByRole("textbox", { name: "Two" })).toBeVisible();
		expect(back.form.values.a).toBe("secret");
		back.screen.unmount();

		clearDrafts({ scope: "u1" });
		expect(Object.keys(localStorage).filter((k) => k.includes(":u1:"))).toHaveLength(0);
		expect(Object.keys(localStorage).filter((k) => k.includes(":u2:"))).toHaveLength(1);
	});

	it("a draft older than ttlDays is dropped", async () => {
		const DAY = 86_400_000;
		const save = (age: number) =>
			localStorage.setItem(
				"ca-step-form:u1:order",
				JSON.stringify({ v: 1, savedAt: Date.now() - age, step: "a", values: { a: "old" } })
			);
		save(DAY - 60_000);
		const same = await setup({ steps: steps(), persist: persist("u1", 1) });
		expect(same.form.values.a).toBe("old");
		same.screen.unmount();
		save(DAY + 60_000);
		const late = await setup({ steps: steps(), persist: persist("u1", 1) });
		expect(late.form.values.a).toBe("");
		expect(Object.keys(localStorage).filter((k) => k.includes(":u1:"))).toHaveLength(0);
	});

	it("a draft of an older version keeps only the fields of the same shape and restarts at step 1 if its step is gone", async () => {
		localStorage.setItem(
			"ca-step-form:u1:order",
			JSON.stringify({
				v: 1,
				savedAt: Date.now(),
				step: "gone",
				values: { a: "kept", b: ["not", "a", "string"] },
			})
		);
		const { form } = await setup({ steps: steps(), persist: persist("u1") });
		expect(form.values.a).toBe("kept");
		expect(form.values.b).toBe("");
		expect(form.index).toBe(0);
	});

	it("reset returns to this form's initial answers, and prefill seeds an editable form", async () => {
		const { screen, form } = await setup({ steps: steps(), initialValues: { a: "first" } });
		form.setValue("a", "changed");
		form.reset();
		expect(form.values.a).toBe("first");
		const { prefillStepForm } = await import("./index.js");
		prefillStepForm(form, { a: "seeded" });
		await expect.element(screen.getByRole("textbox", { name: "Two" })).toBeVisible();
		await screen.getByRole("button", { name: /^One: seeded/ }).click();
		await expect.element(screen.getByRole("textbox", { name: "One" })).toHaveValue("seeded");
	});

	it("setValue with a function never loses an update", async () => {
		const { form } = await setup({ steps: [{ id: "l", label: "L", kind: "list" }] });
		form.setValue("l", (p: unknown) => [...(p as string[]), "a"]);
		form.setValue("l", (p: unknown) => [...(p as string[]), "b"]);
		expect(form.values.l).toEqual(["a", "b"]);
	});
});

describe("StepSearch and StepList in the wizard #1119", () => {
	const people = [
		{ value: "1", label: "Ana Lima" },
		{ value: "2", label: "Ana Lima Souza" },
	];

	it("Enter uses the exact name, otherwise the typed text becomes a new entry", async () => {
		const search = vi.fn(async (q: string) =>
			people.filter((p) => p.label.toLowerCase().includes(q.toLowerCase()))
		);
		const { screen, form } = await setup({
			steps: [{ id: "p", label: "Who", kind: "search", search }],
		});
		const box = screen.getByRole("combobox", { name: "Who" });
		await box.fill("ana");
		await expect.element(screen.getByRole("option", { name: "Ana Lima Souza" })).toBeVisible();
		await expect.element(screen.getByRole("option", { name: "New: “ana”" })).toBeVisible();
		await userEvent.keyboard("{Enter}");
		expect(form.values.p).toEqual({ value: "ana", label: "ana", isNew: true });
	});

	it("Enter while the request is pending waits and then uses the answer, never an older one", async () => {
		const gate = Promise.withResolvers<{ value: string; label: string }[]>();
		const search = vi.fn((q: string) =>
			q === "ana lima" ? gate.promise : Promise.resolve([{ value: "9", label: "Older" }])
		);
		const { screen, form } = await setup({
			steps: [{ id: "p", label: "Who", kind: "search", search }],
		});
		await screen.getByRole("combobox", { name: "Who" }).fill("ana lima");
		await expect.poll(() => search.mock.calls.length).toBe(1);
		await userEvent.keyboard("{Enter}");
		expect(form.values.p).toBeNull();
		gate.resolve(people);
		await expect.poll(() => (form.values.p as { value: string } | null)?.value).toBe("1");
	});

	it("a list step adds items, summarises them, and needs at least one", async () => {
		const { screen, form } = await setup({
			steps: [
				{
					id: "items",
					label: "Items",
					kind: "list",
					fields: [
						{ id: "name", label: "Name" },
						{ id: "qty", label: "Qty", type: "number", default: "1" },
					],
				},
			],
		});
		await screen.getByRole("button", { name: "Continue" }).click();
		await expect.element(screen.getByRole("alert")).toHaveTextContent("Add at least 1 item");
		await screen.getByRole("textbox", { name: "Name" }).fill("Pen");
		await userEvent.keyboard("{Enter}");
		await expect.element(screen.getByText("1 item")).toBeVisible();
		expect(form.values.items).toEqual([{ name: "Pen", qty: "1" }]);
		await expect.element(screen.getByText("Pen · 1")).toBeVisible();
		await screen.getByRole("button", { name: "+ Add another item" }).click();
		await screen.getByRole("textbox", { name: "Name" }).fill("Ink");
		await userEvent.keyboard("{Enter}");
		await screen.getByRole("button", { name: "Remove item 1" }).click();
		await expect.element(screen.getByText("Ink · 1")).toBeVisible();
		await expect.element(screen.getByText("Pen · 1")).not.toBeInTheDocument();
		expect(await checkA11y(document.body, PORTAL)).toHaveNoViolations();
	});
});
