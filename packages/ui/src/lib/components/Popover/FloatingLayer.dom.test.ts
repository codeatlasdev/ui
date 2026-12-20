import { afterEach, describe, expect, it } from "bun:test";
import { createRawSnippet } from "svelte";
import { frame, type HeldExit, holdExit } from "../../../../tests/_helpers/dom-layer/exit.ts";
import { stubPopoverApi } from "../../../../tests/_helpers/dom-layer/popover.ts";
import { render, until } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import DatePicker from "../Date/DatePicker.svelte";
import Popover from "./Popover.svelte";

stubPopoverApi();

const text = (html: string) => createRawSnippet(() => ({ render: () => `<span>${html}</span>` }));

// #1801: a closing layer stays painted for its exit. It must not take the press meant for what is under it, nor
// focus or the accessibility tree: `inert` (hit-tested as `pointer-events: none`), the way a released modal is.
describe("a floating layer while it closes (#1801)", () => {
	let exit: HeldExit | undefined;
	afterEach(() => exit?.restore());

	it("a popover is inert for its whole exit and live again when reopened", async () => {
		const screen = render(Popover, {
			open: true,
			trigger: text("Open"),
			children: text("Body"),
		} as never);
		const layer = await until(() => document.querySelector<HTMLElement>(".ca-popover-content"));
		expect(layer.inert).toBe(false);
		exit = holdExit();
		await screen.rerender({ open: false });
		await frame();
		expect(layer.isConnected).toBe(true);
		expect(layer.inert).toBe(true);
		await screen.rerender({ open: true });
		expect(layer.inert).toBe(false);
	});

	it("a date picker's calendar is inert while it closes", async () => {
		const screen = render(DatePicker, { label: "Delivery", open: true } as never);
		const layer = await until(() => document.querySelector<HTMLElement>(".ca-date__content"));
		expect(layer.inert).toBe(false);
		exit = holdExit();
		await screen.rerender({ open: false });
		await frame();
		expect(layer.isConnected).toBe(true);
		expect(layer.inert).toBe(true);
	});
});
