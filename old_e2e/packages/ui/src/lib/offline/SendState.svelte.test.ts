import { describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import SendState from "./SendState.svelte";

describe("SendState (#1117)", () => {
	it("sending says so", async () => {
		const screen = await render(SendState, { status: "sending" });
		await expect.element(screen.getByText("Sending…")).toBeVisible();
		expect(screen.getByRole("button").elements()).toHaveLength(0);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("failed keeps the card with Try again, and Discard when asked for", async () => {
		const onretry = vi.fn();
		const ondiscard = vi.fn();
		const screen = await render(SendState, { status: "failed", onretry, ondiscard });
		await expect.element(screen.getByText("Not sent.")).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		await screen.getByRole("button", { name: "Try again" }).click();
		await screen.getByRole("button", { name: "Discard" }).click();
		expect(onretry).toHaveBeenCalledTimes(1);
		expect(ondiscard).toHaveBeenCalledTimes(1);
	});

	it("shows no button for a handler it was not given", async () => {
		const screen = await render(SendState, { status: "failed" });
		expect(screen.getByRole("button").elements()).toHaveLength(0);
	});
});
