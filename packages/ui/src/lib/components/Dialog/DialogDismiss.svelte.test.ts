import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { settled } from "../../../../tests/settled";
import Harness from "./DialogDismiss.test.svelte";

// #1334: a modal dismissed by a press outside (the scrim) must not take the next press on the page,
// and an animation that never ends inside it (a spinner) must not keep it mounted.

/** Stretches every exit so the checks run while the dialog is still painted for it (#1009). */
function slowExit() {
	const style = document.createElement("style");
	style.textContent =
		'dialog.ca-overlay[data-state="closed"], dialog.ca-overlay[data-state="closed"] * { animation-duration: 60s !important; transition-duration: 60s !important; }';
	document.head.append(style);
	return style;
}

async function openDialog(spinner = false) {
	const screen = await render(Harness, { spinner });
	await screen.getByRole("button", { name: "Open" }).click();
	await expect.element(page.getByRole("dialog")).toBeVisible();
	await settled();
	return { screen, dialog: document.querySelector("dialog.ca-overlay") as HTMLDialogElement };
}

describe("Dialog dismissed outside (#1334)", () => {
	it("the first press on the page after a scrim dismissal reaches it", async () => {
		const { screen, dialog } = await openDialog();
		const slow = slowExit();
		// A press on the scrim, outside the panel.
		await page.elementLocator(document.body).click({ position: { x: 4, y: 4 } });
		await expect.poll(() => dialog.dataset.state).toBe("closed");
		expect(dialog.isConnected).toBe(true);
		const other = screen.getByRole("button", { name: "Other" }).element();
		const r = other.getBoundingClientRect();
		const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
		expect(hit && other.contains(hit)).toBe(true);
		await screen.getByRole("button", { name: "Other" }).click();
		await expect.element(screen.getByTestId("clicks")).toHaveTextContent("1");
		for (const a of dialog.getAnimations({ subtree: true })) a.finish();
		slow.remove();
	});

	it("an endless animation inside does not keep the closed dialog mounted", async () => {
		const { dialog } = await openDialog(true);
		expect(
			dialog
				.getAnimations({ subtree: true })
				.some((a) => a.effect?.getComputedTiming().endTime === Infinity)
		).toBe(true);
		await page.elementLocator(document.body).click({ position: { x: 4, y: 4 } });
		await expect.poll(() => dialog.isConnected, { timeout: 3000 }).toBe(false);
	});
});
