import { describe, expect, it } from "bun:test";
import type { ComponentProps } from "svelte";
import { frame } from "../../../../tests/_helpers/dom-layer/exit.ts";
import { click, render, until } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { layers } from "../../stores/layers.svelte.ts";
import AlertDialog from "./AlertDialog.svelte";

type Confirm = ComponentProps<typeof AlertDialog>["onconfirm"];

/** Confirms a dialog whose `onconfirm` is `confirm`; true while it is still open afterwards. */
async function openAfter(confirm: Confirm) {
	const screen = render(AlertDialog, {
		open: true,
		title: "Delete the row?",
		confirmLabel: "Delete",
		onconfirm: confirm,
	});
	await until(() => layers.modalOpen || null);
	const button = [...document.querySelectorAll("dialog button")].find(
		(b) => b.textContent?.trim() === "Delete"
	);
	await click(button as HTMLElement);
	await frame();
	const open = layers.modalOpen;
	await screen.rerender({ open: false });
	await until(() => !layers.modalOpen || null);
	return open;
}

// #2432: a mutation's promise (`Promise<Row>`) goes in as it is; only an exact `false` keeps the dialog.
describe("AlertDialog onconfirm (#2432)", () => {
	it("closes on any answer but false", async () => {
		expect(await openAfter(() => Promise.resolve({ id: 1 }))).toBe(false);
		expect(await openAfter(() => 0)).toBe(false);
	});

	it("stays open on false", async () => {
		expect(await openAfter(async () => false)).toBe(true);
	});
});
