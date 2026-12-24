import { afterEach, describe, expect, it } from "bun:test";
import { render, until } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { toast } from "../../stores/toast.svelte.ts";
import Toaster from "./Toaster.svelte";

afterEach(() => {
	for (const item of [...toast.items]) toast.remove(item.id);
});

const shown = (root: ParentNode) =>
	[...root.querySelectorAll(".ca-toast__message")].map((m) => m.textContent);

// #2509: a second Toaster (in a theme island) showed every toast again.
describe("two Toasters (#2509)", () => {
	it("shows each toast once, in the Toaster it was sent to", async () => {
		const root = render(Toaster);
		const island = render(Toaster, { id: "board", inline: true });
		toast.success("Saved");
		toast.success("New order", { toaster: "board" });
		await until(() => shown(document).length >= 2 || null);
		expect(shown(root.container)).toEqual(["Saved"]);
		expect(shown(island.container)).toEqual(["New order"]);
	});

	it("shows a toast for a Toaster that is not there in the default one", async () => {
		const root = render(Toaster);
		toast.show("Lost", { toaster: "gone" });
		await until(() => shown(document).length || null);
		expect(shown(root.container)).toEqual(["Lost"]);
	});

	it("caps each Toaster on its own", async () => {
		render(Toaster, { max: 2 });
		render(Toaster, { id: "board", max: 1 });
		for (const m of ["a", "b"]) toast.show(m);
		for (const m of ["c", "d"]) toast.show(m, { toaster: "board" });
		expect(toast.items.map((i) => i.message)).toEqual(["a", "b", "d"]);
	});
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

async function swipeable(position?: "top-center") {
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
		const { el } = await swipeable();
		drag(el, 0, 4);
		drag(el, 0, -50);
		drag(el, 0, 40, "mouse");
		expect(toast.items).toHaveLength(1);
		drag(el, 0, 40);
		expect(toast.items).toHaveLength(0);
	});

	it("goes up on a top stack", async () => {
		drag((await swipeable("top-center")).el, 0, -40);
		expect(toast.items).toHaveLength(0);
	});

	it("goes sideways", async () => {
		drag((await swipeable()).el, -140, 0);
		expect(toast.items).toHaveLength(0);
	});

	it("keeps the action tappable", async () => {
		const { el, runs } = await swipeable();
		el.querySelector<HTMLElement>(".ca-toast__action")!.click();
		expect(runs()).toBe(1);
	});
});

// With no coloured stripe, the kind is the icon's shape for the eye and a word for a screen reader.
describe("toast kind", () => {
	it("is said before the message, except for a plain one", async () => {
		render(Toaster);
		toast.error("Not saved");
		toast.show("Hello");
		const toasts = await until(() => {
			const all = [...document.querySelectorAll(".ca-toast")];
			return all.length === 2 ? all : null;
		});
		expect(toasts.map((t) => t.querySelector(".ca-toast__body")!.textContent!.trim())).toEqual([
			"Error: Not saved",
			"Hello",
		]);
	});
});
