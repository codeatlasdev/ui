import { afterEach, describe, expect, it, spyOn } from "bun:test";
import { stubPopoverApi } from "../../../../tests/_helpers/dom-layer/popover.ts";
import { click, render, until } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { toast } from "../../stores/toast.svelte.js";
import Harness from "./CustomToastHost.test.svelte";

// #3078: an app that draws `toast.items` itself gets what the Toaster gets over a modal, or is told.
stubPopoverApi();
afterEach(() => {
	for (const t of [...toast.items]) toast.remove(t.id);
});
const cards = () => document.querySelector<HTMLElement>('[data-testid="cards"]') as HTMLElement;
const host = () => cards().closest("dialog")?.querySelector("h2")?.textContent ?? "page";
// The warning loads its chunk, then looks on the next tick.
const tick = async () => {
	await import("../../stores/toast-warn.svelte.ts");
	for (let i = 0; i < 2; i++) await new Promise((r) => setTimeout(r, 0));
};

describe("a toast host of the app's own over a modal", () => {
	it("follows the topmost dialog and goes home", async () => {
		const screen = render(Harness, {});
		toast.show("Link copied", { duration: 0 });
		for (const [first, second, at] of [
			[true, false, "Settings"],
			[true, true, "Delete?"],
			[true, false, "Settings"],
			[false, false, "page"],
		] as const) {
			await screen.rerender({ first, second });
			await until(() => host() === at || null);
		}
		expect(cards().parentElement?.dataset.testid).toBe("home");
		expect(cards().hasAttribute("popover")).toBe(false);
	});

	it("a press on the notice does not close the dialog", async () => {
		let closed = 0;
		render(Harness, { first: true, onclose: () => closed++ });
		toast.show("Link copied", { duration: 0 });
		await until(() => host() === "Settings" || null);
		await click(cards().querySelector("li") as HTMLElement);
		expect([closed, host()]).toEqual([0, "Settings"]);
	});

	it.each([
		["without the attachment", false, 1],
		["with it", true, 0],
	])("warns %s", async (_, attach, times) => {
		const warn = spyOn(console, "warn").mockImplementation(() => {});
		render(Harness, { first: true, attach });
		await tick();
		toast.show("Link copied", { duration: 0 });
		await tick();
		expect(warn.mock.calls.filter((c) => String(c[0]).includes("overModal"))).toHaveLength(times);
		warn.mockRestore();
	});
});
