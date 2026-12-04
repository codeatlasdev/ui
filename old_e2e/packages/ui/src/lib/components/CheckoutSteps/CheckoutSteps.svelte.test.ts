import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { q } from "../../../../tests/dom";
import { setLocale } from "../../i18n/index.js";
import Harness from "./CheckoutSteps.test.svelte";

afterEach(() => setLocale("en"));

const openSteps = (root: ParentNode) => root.querySelectorAll("[data-open]");

describe("CheckoutSteps (#1144)", () => {
	it("one step is open at a time, and opening another closes the first", async () => {
		const screen = await render(Harness, { initial: "details", done: ["identify"] });
		expect(openSteps(screen.container)).toHaveLength(1);
		await expect.element(screen.getByLabelText("Full name")).toBeVisible();
		await expect.element(screen.getByLabelText("Email")).not.toBeInTheDocument();
		await screen.getByRole("button", { name: "Edit Identify" }).click();
		expect(openSteps(screen.container)).toHaveLength(1);
		await expect.element(screen.getByLabelText("Email")).toBeVisible();
		await expect.element(screen.getByLabelText("Full name")).not.toBeInTheDocument();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("a finished step shows its summary and an Edit button; others do not", async () => {
		const screen = await render(Harness, { initial: "payment", done: ["identify", "details"] });
		await expect.element(screen.getByText("ana@example.com")).toBeVisible();
		await expect.element(screen.getByText("Ana Lima, Rua A 10")).toBeVisible();
		expect(screen.getByRole("button", { name: /^Edit/ }).elements()).toHaveLength(2);
		// The open step and an upcoming one have no Edit.
		const upcoming = await render(Harness, { initial: "identify" });
		expect(upcoming.container.querySelectorAll(".ca-checkout-steps__edit")).toHaveLength(0);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("Edit reports the step and moves focus to its first field", async () => {
		const onedit = vi.fn();
		const screen = await render(Harness, {
			initial: "payment",
			done: ["identify", "details"],
			onedit,
		});
		await screen.getByRole("button", { name: "Edit Identify" }).click();
		expect(onedit).toHaveBeenCalledWith("identify");
		await expect.element(screen.getByLabelText("Email")).toHaveFocus();
	});

	it("moving on focuses the first field of the next step, never on first paint", async () => {
		const screen = await render(Harness, { initial: "identify" });
		expect(
			q(document, "body").contains(document.activeElement) &&
				document.activeElement?.matches("input")
		).toBeFalsy();
		await screen.getByRole("button", { name: "Continue from Identify" }).click();
		await expect.element(screen.getByLabelText("Full name")).toHaveFocus();
		await screen.getByRole("button", { name: "Continue from Details" }).click();
		await expect.element(screen.getByLabelText("Card number")).toHaveFocus();
		expect(openSteps(screen.container)).toHaveLength(1);
	});

	it("the open step is marked and the Edit label is translated", async () => {
		setLocale("pt-BR");
		const screen = await render(Harness, { initial: "details", done: ["identify"] });
		expect(q(screen.container, "[data-open]").getAttribute("aria-current")).toBe("step");
		await expect.element(screen.getByRole("button", { name: "Editar Identify" })).toBeVisible();
	});
});
