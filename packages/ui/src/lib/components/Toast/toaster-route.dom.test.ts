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
