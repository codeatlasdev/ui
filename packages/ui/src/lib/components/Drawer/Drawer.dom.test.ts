import { afterAll, afterEach, beforeAll, describe, expect, it } from "bun:test";
import { createRawSnippet, tick } from "svelte";
import {
	byRole,
	checkA11y,
	press,
	render,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Drawer from "./Drawer.svelte";

// #2343: `resizable` gives a side drawer a separator that pointer and keys move, and the width is kept.
const view = (window as unknown as { happyDOM: { setViewport(v: { width: number }): void } })
	.happyDOM;
const resize = (width: number) => {
	view.setViewport({ width });
	window.dispatchEvent(new Event("resize"));
};
beforeAll(() => resize(1280));
afterAll(() => resize(1280));
afterEach(() => localStorage.removeItem("test-drawer"));

const children = createRawSnippet(() => ({ render: () => "<p>Details</p>" }));
const props = {
	open: true,
	title: "Details",
	resizable: true,
	minWidth: 320,
	maxWidth: 480,
	persist: "test-drawer",
	children,
};

async function open(extra: Record<string, unknown> = {}) {
	const drawer = render(Drawer, { ...props, ...extra });
	await tick();
	const dialog = document.querySelector("dialog") as HTMLDialogElement;
	const handle = () => byRole(document.body, "separator", { name: "Resize panel" });
	const width = () => dialog.style.getPropertyValue("--drawer-w");
	return { drawer, dialog, handle, width };
}

describe("Drawer resizable", () => {
	it("moves with arrow keys, Home and End within the limits", async () => {
		const { handle, width, dialog } = await open();
		expect(width()).toBe("360px");
		await press(handle(), "ArrowLeft");
		expect(width()).toBe("376px");
		await press(handle(), "ArrowRight", { shiftKey: true });
		expect(width()).toBe("320px");
		await press(handle(), "End");
		expect(width()).toBe("480px");
		expect(handle().getAttribute("aria-valuenow")).toBe("480");
		expect(await checkA11y(dialog)).toHaveNoViolations();
	});

	it("grows a left drawer with ArrowRight", async () => {
		const { handle, width } = await open({ side: "left" });
		await press(handle(), "ArrowRight");
		expect(width()).toBe("376px");
	});

	it("follows a pointer drag of the edge", async () => {
		const { handle, width } = await open();
		const fire = (type: string, x: number) =>
			handle().dispatchEvent(
				new PointerEvent(type, { bubbles: true, pointerId: 1, isPrimary: true, clientX: x })
			);
		fire("pointerdown", 900);
		fire("pointermove", 840);
		fire("pointerup", 840);
		await tick();
		expect(width()).toBe("420px");
	});

	it("restores the saved width on the next mount", async () => {
		const first = await open();
		await press(first.handle(), "End");
		first.drawer.unmount();
		document.body.replaceChildren();
		expect((await open()).width()).toBe("480px");
	});

	it("has no handle below fullBleedBelow, on the bottom side or without resizable", async () => {
		const handle = () => document.querySelector('[role="separator"]');
		await open({ fullBleedBelow: "sm" });
		expect(handle()).not.toBeNull();
		resize(500);
		await tick();
		expect(handle()).toBeNull();
		resize(1280);
		await tick();
		expect(handle()).not.toBeNull();
		document.body.replaceChildren();
		await open({ side: "bottom" });
		await open({ resizable: false });
		expect(document.querySelector('[role="separator"]')).toBeNull();
	});
});
