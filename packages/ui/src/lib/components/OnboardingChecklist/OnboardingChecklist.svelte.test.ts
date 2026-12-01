import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { q } from "../../../../tests/dom";
import { setLocale } from "../../i18n/index.js";
import Harness from "./OnboardingChecklist.test.svelte";

afterEach(() => setLocale("en"));

describe("OnboardingChecklist (#1166)", () => {
	it("the count follows a finished step without a reload", async () => {
		const screen = await render(Harness, {});
		await expect.element(screen.getByText("2 of 5")).toBeVisible();
		expect(q(screen.container, "[role=progressbar]").getAttribute("aria-valuenow")).toBe("2");
		await screen.getByRole("button", { name: "Set up" }).click();
		await expect.element(screen.getByText("3 of 5")).toBeVisible();
		expect(q(screen.container, "[role=progressbar]").getAttribute("aria-valuenow")).toBe("3");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("shows the steps of the role only; a finished step has no action", async () => {
		const screen = await render(Harness, { role: "admin" });
		await expect.element(screen.getByText("Invite a teammate")).toBeVisible();
		await expect.element(screen.getByText("Set up payouts")).not.toBeInTheDocument();
		await expect.element(screen.getByText("2 of 4")).toBeVisible();
		expect(screen.getByRole("button", { name: "Add a product" }).elements()).toHaveLength(0);
		expect(screen.getByRole("link", { name: "Take the tour" }).element().getAttribute("href")).toBe(
			"#tour"
		);
	});

	it("a role with no steps renders nothing", async () => {
		const screen = await render(Harness, { role: "guest", restrict: true });
		expect(screen.container.textContent?.trim()).toBe("");
		expect(screen.container.querySelector(".ca-onboarding")).toBeNull();
	});

	it("Dismiss calls ondismiss, and the count reads in pt-BR", async () => {
		setLocale("pt-BR");
		const ondismiss = vi.fn();
		const screen = await render(Harness, { ondismiss });
		await expect.element(screen.getByText("2 de 5")).toBeVisible();
		await screen.getByRole("button", { name: "Dispensar" }).click();
		expect(ondismiss).toHaveBeenCalledTimes(1);
	});
});
