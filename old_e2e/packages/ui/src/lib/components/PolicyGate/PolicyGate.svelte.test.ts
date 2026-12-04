import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { settled } from "../../../../tests/settled";
import { VIEWPORTS } from "../../../../tests/viewports";
import Harness from "./PolicyGate.test.svelte";
import { PolicyNotAcceptedError } from "./policy.js";

const dialog = () => page.getByRole("dialog", { name: "Before you continue" });
const outcome = (s: { getByTestId: (id: string) => { element(): Element } }) =>
	s.getByTestId("outcome");

/** Throws the typed error until `accept` has run, like a server that refuses until the policy is accepted. */
function server() {
	let accepted = false;
	const action = vi.fn(() => {
		if (!accepted) throw new PolicyNotAcceptedError("policy not accepted");
		return "ok";
	});
	const onaccept = vi.fn(() => {
		accepted = true;
	});
	return { action, onaccept };
}

describe("PolicyGate (#1164)", () => {
	it("runs the action straight away when the policy is already accepted", async () => {
		const action = vi.fn(() => "ok");
		const screen = await render(Harness, { action });
		await screen.getByRole("button", { name: "Publish" }).click();
		await expect.element(screen.getByText("done ok")).toBeVisible();
		await expect.element(dialog()).not.toBeInTheDocument();
		expect(action).toHaveBeenCalledOnce();
	});

	it("a policy error opens the modal and the draft survives", async () => {
		const { action, onaccept } = server();
		const screen = await render(Harness, { action, onaccept });
		await screen.getByLabelText("Draft").fill("my unsent post");
		await screen.getByRole("button", { name: "Publish" }).click();
		await expect.element(dialog()).toBeVisible();
		await expect.element(page.getByRole("heading", { name: "Terms" })).toBeVisible();
		expect(onaccept).not.toHaveBeenCalled();
		await settled();
		expect(await checkA11y(document.body)).toHaveNoViolations();
		await userEvent.keyboard("{Escape}");
		await expect.element(dialog()).not.toBeInTheDocument();
		await expect.element(screen.getByLabelText("Draft")).toHaveValue("my unsent post");
	});

	it("accepting runs onaccept, then the action exactly once more", async () => {
		const { action, onaccept } = server();
		const screen = await render(Harness, { action, onaccept });
		await screen.getByRole("button", { name: "Publish" }).click();
		await page.getByRole("button", { name: "Accept and continue" }).click();
		await expect.element(screen.getByText("done ok")).toBeVisible();
		await expect.element(dialog()).not.toBeInTheDocument();
		expect(onaccept).toHaveBeenCalledOnce();
		expect(action).toHaveBeenCalledTimes(2);
	});

	it("declining resolves as cancelled and never reruns", async () => {
		const { action, onaccept } = server();
		const screen = await render(Harness, { action, onaccept });
		await screen.getByRole("button", { name: "Publish" }).click();
		await page.getByRole("button", { name: "Not now" }).click();
		await expect.element(screen.getByText("cancelled")).toBeVisible();
		expect(onaccept).not.toHaveBeenCalled();
		expect(action).toHaveBeenCalledOnce();
	});

	it("an error that is not a policy error passes through, no modal", async () => {
		const action = vi.fn(() => {
			throw new Error("boom");
		});
		const screen = await render(Harness, { action });
		await screen.getByRole("button", { name: "Publish" }).click();
		await expect.element(screen.getByText("failed boom")).toBeVisible();
		await expect.element(dialog()).not.toBeInTheDocument();
	});

	it("a second policy error after accepting is surfaced, not looped", async () => {
		const action = vi.fn(() => {
			throw new PolicyNotAcceptedError("still refused");
		});
		const screen = await render(Harness, { action });
		await screen.getByRole("button", { name: "Publish" }).click();
		await page.getByRole("button", { name: "Accept and continue" }).click();
		await expect.element(screen.getByText("failed still refused")).toBeVisible();
		await expect.element(dialog()).not.toBeInTheDocument();
		expect(action).toHaveBeenCalledTimes(2);
	});

	it("a failing onaccept keeps the modal open, says so, and does not rerun", async () => {
		const { action } = server();
		const onaccept = vi.fn(() => Promise.reject(new Error("offline")));
		const screen = await render(Harness, { action, onaccept });
		await screen.getByRole("button", { name: "Publish" }).click();
		await page.getByRole("button", { name: "Accept and continue" }).click();
		await expect
			.element(page.getByText("We could not save your acceptance. Try again."))
			.toBeVisible();
		await expect.element(dialog()).toBeVisible();
		expect(action).toHaveBeenCalledOnce();
		expect(outcome(screen).element().textContent).toBe("");
	});

	it("long text scrolls inside the modal at 390x844 and Accept stays visible", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const policy = Array.from(
			{ length: 80 },
			(_, i) => `## Rule ${i + 1}\n\nWe ask that every post stays kind, honest and on topic.`
		).join("\n\n");
		const { action, onaccept } = server();
		const screen = await render(Harness, { policy, action, onaccept });
		await screen.getByRole("button", { name: "Publish" }).click();
		await expect.element(dialog()).toBeVisible();
		await settled();
		const text = document.querySelector<HTMLElement>(".ca-policy__text");
		expect(text).not.toBeNull();
		expect(text?.scrollHeight).toBeGreaterThan((text?.clientHeight ?? 0) + 50);
		const accept = page
			.getByRole("button", { name: "Accept and continue" })
			.element()
			.getBoundingClientRect();
		expect(accept.top).toBeGreaterThanOrEqual(0);
		expect(accept.bottom).toBeLessThanOrEqual(window.innerHeight);
		const panel = document.querySelector("dialog.ca-dialog")?.getBoundingClientRect();
		expect(panel?.bottom).toBeLessThanOrEqual(window.innerHeight);
		expect(await checkA11y(document.body)).toHaveNoViolations();
	});
});
