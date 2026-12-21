import { describe, expect, it } from "bun:test";
import { press, render, until } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import Harness from "./OwnHistory.test.svelte";

const out = (root: HTMLElement, id: string) =>
	root.querySelector(`[data-testid='${id}']`)?.textContent;
const nodeEl = (root: HTMLElement, id: string) =>
	root.querySelector<HTMLElement>(`[data-ca-canvas-node='${id}']`) as HTMLElement;

describe("Canvas with the app's own history (#1835)", () => {
	it("Control+Z and Control+Shift+Z call onundo and onredo, not the canvas history", async () => {
		const { container } = render(Harness, { own: true });
		const a = nodeEl(container, "a");
		await press(a, "ArrowRight", { altKey: true });
		await press(a, "z", { ctrlKey: true });
		await press(a, "z", { ctrlKey: true });
		await press(a, "z", { ctrlKey: true, shiftKey: true });
		expect(out(container, "undos")).toBe("1");
		// The canvas changed the document once (the move) and never rolled it back itself.
		expect(out(container, "log")).toBe("move:keys:a");
	});

	it("onchange names what changed: a move with its gesture key, a delete, the canvas's own undo", async () => {
		const { container } = render(Harness, { own: false });
		const a = nodeEl(container, "a");
		await press(a, "ArrowRight", { altKey: true });
		await press(a, "ArrowRight", { altKey: true });
		await press(a, "Delete");
		await until(() => !nodeEl(container, "a") || null);
		await press(nodeEl(container, "b"), "z", { ctrlKey: true });
		expect(out(container, "log")).toBe("move:keys:a move:keys:a delete: undo:");
	});
});
