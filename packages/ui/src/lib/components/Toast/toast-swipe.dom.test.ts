import { afterEach, describe, expect, it } from "bun:test";
import { render, until } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { toast } from "../../stores/toast.svelte.ts";
import Toaster from "./Toaster.svelte";

afterEach(() => {
	for (const item of [...toast.items]) toast.remove(item.id);
});

function drag(el: Element, dx: number, dy: number, type = "touch") {
	const at = (name: string, x: number, y: number) =>
		el.dispatchEvent(
			new PointerEvent(name, {
				bubbles: true,
				pointerId: 1,
				isPrimary: true,
				pointerType: type,
				clientX: x,
				clientY: y,
			})
		);
	at("pointerdown", 0, 0);
	at("pointermove", dx / 2, dy / 2);
	at("pointermove", dx, dy);
	at("pointerup", dx, dy);
}

async function shown(position?: "top-center") {
	let runs = 0;
	render(Toaster, position ? { position } : {});
	toast.show("Saved", { action: { label: "Undo", onClick: () => runs++ } });
	const el = await until(() => document.querySelector<HTMLElement>(".ca-toast"));
	Object.defineProperties(el, {
		offsetHeight: { value: 60 },
		offsetWidth: { value: 360 },
	});
	return { el, runs: () => runs };
}

// #2842: on a phone the only ways out were a small button and the timer.
describe("swipe a toast away", () => {
	it("dismisses past half its height towards its edge, not the other way or for a 4px drag", async () => {
		const { el } = await shown();
		drag(el, 0, 4);
		drag(el, 0, -50);
		drag(el, 0, 40, "mouse");
		expect(toast.items).toHaveLength(1);
		drag(el, 0, 40);
		expect(toast.items).toHaveLength(0);
	});

	it("goes up on a top stack", async () => {
		drag((await shown("top-center")).el, 0, -40);
		expect(toast.items).toHaveLength(0);
	});

	it("goes sideways", async () => {
		drag((await shown()).el, -140, 0);
		expect(toast.items).toHaveLength(0);
	});

	it("keeps the action tappable", async () => {
		const { el, runs } = await shown();
		el.querySelector<HTMLElement>(".ca-toast__action")!.click();
		expect(runs()).toBe(1);
	});
});
