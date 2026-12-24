import { afterAll, beforeAll, describe, expect, it, mock } from "bun:test";
import { createRawSnippet, flushSync, tick } from "svelte";
import { render, until } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Drawer from "../Drawer/Drawer.svelte";
import { sheetDrag } from "../Sheet/drag-load.ts";
import Dialog from "./Dialog.svelte";

const view = (window as unknown as { happyDOM: { setViewport(v: { width: number }): void } })
	.happyDOM;
beforeAll(() => view.setViewport({ width: 390 }));
afterAll(() => view.setViewport({ width: 1280 }));

const children = createRawSnippet(() => ({ render: () => '<input aria-label="Name" />' }));

/** A finger on `from` that goes down by `dy` and lifts, slowly enough not to be a flick. */
async function drag(from: Element, dy: number) {
	const fire = (type: string, y: number, at: number) => {
		const e = new Event(type, { bubbles: true, cancelable: true });
		Object.defineProperty(e, "touches", { value: [{ clientX: 100, clientY: y }] });
		Object.defineProperty(e, "timeStamp", { value: at });
		from.dispatchEvent(e);
	};
	fire("touchstart", 100, 0);
	fire("touchmove", 110, 100);
	fire("touchmove", 100 + dy, 2000);
	fire("touchend", 100 + dy, 2100);
	flushSync();
	await tick();
}

const cases = [
	["Dialog", Dialog, ".ca-dialog__title"],
	["Drawer", Drawer, ".ca-drawer__title"],
] as const;

describe('mobile="sheet" drags down to close (#2839, #2840)', () => {
	for (const [name, component, title] of cases) {
		it(`${name}: closes past the threshold, stays on a short drag`, async () => {
			const onOpenChange = mock();
			const props = { open: true, title: "New", mobile: "sheet", swipeToDismiss: true };
			render(component, { ...props, onOpenChange, children } as never);
			const dialog = document.querySelector("dialog")!;
			// dialog.css: the panel itself takes no touch scrolling; only its children do.
			dialog.style.touchAction = "none";
			// The drag loads as the sheet opens.
			await until(() => dialog.hasAttribute("data-swipe"));
			Object.defineProperty(dialog, "getBoundingClientRect", { value: () => ({ height: 400 }) });
			await drag(document.querySelector(title)!, 40);
			expect(onOpenChange).not.toHaveBeenCalled();
			expect(dialog.style.translate).toBe("");
			await drag(document.querySelector(title)!, 350);
			expect(onOpenChange).toHaveBeenCalledWith(false);
		});
	}

	it("still closes by its button when the drag cannot load", async () => {
		const load = sheetDrag.load;
		sheetDrag.load = () => Promise.reject(new Error("offline"));
		const onOpenChange = mock();
		render(Dialog, {
			open: true,
			title: "New",
			mobile: "sheet",
			swipeToDismiss: true,
			onOpenChange,
			children,
		});
		await tick();
		sheetDrag.load = load;
		expect(document.querySelector("dialog")!.hasAttribute("data-swipe")).toBe(false);
		document.querySelector<HTMLElement>(".ca-layer-close")!.click();
		flushSync();
		expect(onOpenChange).toHaveBeenCalledWith(false);
	});
});
