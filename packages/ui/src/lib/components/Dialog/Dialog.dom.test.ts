import { afterEach, describe, expect, it, mock, spyOn } from "bun:test";
import { press, render, until } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { layers } from "../../stores/layers.svelte.ts";
import Dialog from "./Dialog.svelte";

/** An exit animation that plays until `finish()`: the presence keeps the closing node until it settles. */
function holdExit() {
	let finish = () => {};
	const finished = new Promise<void>((resolve) => (finish = resolve));
	const exit = {
		playState: "running",
		effect: { getComputedTiming: () => ({ endTime: 250 }) },
		finished,
	} as unknown as Animation;
	const spy = spyOn(HTMLElement.prototype, "getAnimations").mockImplementation(() => [exit]);
	return { finish, restore: () => spy.mockRestore() };
}

const frame = () => new Promise((r) => requestAnimationFrame(r));

describe("Dialog reopened during its exit (#1789)", () => {
	let exit: { finish(): void; restore(): void } | undefined;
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
