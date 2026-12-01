import { tick } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import Tip from "./Tip.test.svelte";

beforeEach(() => localStorage.clear());
afterEach(() => localStorage.clear());

describe("Tip (#1166)", () => {
	it("shows once and stays dismissed after a reload", async () => {
		const first = await render(Tip, { id: "export", userId: "u1" });
		await expect.element(first.getByText("Exports run overnight.")).toBeVisible();
		expect(await checkA11y(first.container)).toHaveNoViolations();
		await first.getByRole("button", { name: "Dismiss" }).click();
		await expect.element(first.getByText("Exports run overnight.")).not.toBeInTheDocument();
		first.unmount();
		// A reload: a fresh mount over the same storage.
		const again = await render(Tip, { id: "export", userId: "u1" });
		await tick();
		expect(again.container.textContent).not.toContain("Exports run overnight");
	});

	it("is remembered per user and per tip", async () => {
		const first = await render(Tip, { id: "export", userId: "u1" });
		await first.getByRole("button", { name: "Dismiss" }).click();
		first.unmount();
		const other = await render(Tip, { id: "export", userId: "u2" });
		await expect.element(other.getByText("Exports run overnight.")).toBeVisible();
		other.unmount();
		const another = await render(Tip, { id: "filters", userId: "u1" });
		await expect.element(another.getByText("Exports run overnight.")).toBeVisible();
	});

	it("calls ondismiss once when dismissed", async () => {
		const ondismiss = vi.fn();
		const screen = await render(Tip, { id: "export", userId: "u1", ondismiss });
		await screen.getByRole("button", { name: "Dismiss" }).click();
		expect(ondismiss).toHaveBeenCalledTimes(1);
	});
});
