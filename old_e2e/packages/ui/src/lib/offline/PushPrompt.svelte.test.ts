import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import { settled } from "../../../tests/settled";
import Harness from "./PushPromptHarness.test.svelte";
import type { PushState } from "./push.svelte.js";

// #1111: the screen of each push state: pre-prompt, busy, on, denied with how to allow again, error.
const mount = async (state: PushState) => {
	const calls: string[] = [];
	const screen = await render(Harness, { state, calls });
	return { screen, calls };
};

describe("PushPrompt (#1111)", () => {
	it("idle is the pre-prompt: it explains and asks only when the button is pressed", async () => {
		const { calls } = await mount("idle");
		await expect.element(page.getByText("Turn on notifications")).toBeVisible();
		expect(calls).toEqual([]);
		await page.getByRole("button", { name: "Turn on" }).click();
		expect(calls).toEqual(["enable"]);
	});

	it("subscribing disables the button and says so", async () => {
		await mount("subscribing");
		const button = page.getByRole("button", { name: "Turning on…" });
		await expect.element(button).toBeDisabled();
	});

	it("subscribed says it is on and turns off", async () => {
		const { calls } = await mount("subscribed");
		await expect.element(page.getByText("Notifications are on")).toBeVisible();
		await page.getByRole("button", { name: "Turn off" }).click();
		expect(calls).toEqual(["disable"]);
	});

	it("denied explains how to allow them again and re-reads the permission", async () => {
		const { calls } = await mount("denied");
		await expect.element(page.getByText("Notifications are blocked")).toBeVisible();
		await expect.element(page.getByText(/address bar|Settings/)).toBeVisible();
		expect(page.getByRole("button", { name: "Turn on" }).elements()).toHaveLength(0);
		await page.getByRole("button", { name: "Try again" }).click();
		expect(calls).toEqual(["refresh"]);
	});

	it("error shows the reason and tries again", async () => {
		const { calls } = await mount("error");
		await expect.element(page.getByText("Could not turn on notifications")).toBeVisible();
		await expect.element(page.getByText("server said 500")).toBeVisible();
		await page.getByRole("button", { name: "Try again" }).click();
		expect(calls).toEqual(["enable"]);
	});

	it("unsupported renders nothing", async () => {
		const { screen } = await mount("unsupported");
		expect(screen.container.querySelector(".ca-push-prompt")).toBeNull();
	});

	it.each(["idle", "subscribing", "subscribed", "denied", "error"] as const)(
		"%s passes axe",
		async (state) => {
			const { screen } = await mount(state);
			await expect.element(page.getByRole("button").first()).toBeVisible();
			await settled();
			expect(await checkA11y(screen.container)).toHaveNoViolations();
		}
	);
});
