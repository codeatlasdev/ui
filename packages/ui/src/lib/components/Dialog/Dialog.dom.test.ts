import { afterEach, describe, expect, it, mock, spyOn } from "bun:test";
import { frame, type HeldExit, holdExit } from "../../../../tests/_helpers/dom-layer/exit.ts";
import { stubPopoverApi } from "../../../../tests/_helpers/dom-layer/popover.ts";
import { press, render, until } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { layers } from "../../stores/layers.svelte.ts";
import Dialog from "./Dialog.svelte";

stubPopoverApi();

describe("Dialog exit", () => {
	let exit: HeldExit | undefined;
	afterEach(() => exit?.restore());

	// Only the top layer paints `::backdrop`: a dialog that leaves it loses its scrim in one frame.
	it("stays in the top layer while it fades, and gives the page back at once", async () => {
		const screen = render(Dialog, { open: true, title: "Delete?" } as never);
		await until(() => layers.modalOpen || null);
		const dialog = document.querySelector("dialog") as HTMLDialogElement;
		const show = spyOn(dialog, "showPopover");
		exit = holdExit();
		await screen.rerender({ open: false });
		await frame();
		expect(show).toHaveBeenCalledTimes(1);
		expect(dialog.getAttribute("popover")).toBe("manual");
		expect(dialog.open).toBe(true);
		expect(dialog.inert).toBe(true);
		expect(document.body.style.overflow).toBe("");

		await screen.rerender({ open: true });
		await until(() => layers.modalOpen || null);
		expect(dialog.hasAttribute("popover")).toBe(false);
		await screen.rerender({ open: false });
		await frame();
		exit.finish();
		await until(() => !document.querySelector("dialog") || null);
	});
});

describe("Dialog reopened during its exit (#1789)", () => {
	let exit: HeldExit | undefined;
	afterEach(() => exit?.restore());

	/** Open, close, and open again while the exit animation still plays. */
	async function reopenDuringExit(onOpenChange = mock()) {
		const screen = render(Dialog, { open: true, title: "Delete?", onOpenChange } as never);
		await until(() => layers.modalOpen || null);
		exit = holdExit();
		await screen.rerender({ open: false });
		await frame();
		expect((document.querySelector("dialog") as HTMLDialogElement).inert).toBe(true);
		expect(document.body.style.overflow).toBe("");
		await until(() => !layers.modalOpen || null);
		await screen.rerender({ open: true });
		await until(() => layers.modalOpen || null);
		return screen;
	}

	it("is modal again: in the stack, not inert, scroll locked, Escape reaches it", async () => {
		const onOpenChange = mock();
		await reopenDuringExit(onOpenChange);
		const dialog = document.querySelector("dialog") as HTMLDialogElement;
		expect(dialog.inert).toBe(false);
		expect(dialog.dataset.state).toBe("open");
		expect(document.body.style.overflow).toBe("hidden");
		await press(dialog, "Escape");
		expect(onOpenChange).toHaveBeenCalledWith(false);
	});

	it("a later close gives the page back: no layer, no scroll lock", async () => {
		const screen = await reopenDuringExit();
		await screen.rerender({ open: false });
		await frame();
		exit?.finish();
		await until(() => !document.querySelector("dialog") || null);
		expect(layers.modalOpen).toBe(false);
		expect(document.body.style.overflow).toBe("");
	});
});
