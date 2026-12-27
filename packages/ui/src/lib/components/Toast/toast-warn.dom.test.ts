import { afterEach, describe, expect, it, spyOn } from "bun:test";
import { stubPopoverApi } from "../../../../tests/_helpers/dom-layer/popover.ts";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { toast } from "../../stores/toast.svelte.js";
import Harness from "./ToastWarn.test.svelte";

// #3078: a toast born while a modal is open belongs above it; one that was there first stays below.
stubPopoverApi();
afterEach(() => {
	for (const t of [...toast.items]) toast.remove(t.id);
});
// The warning loads its chunk, then looks on the next tick.
const tick = async () => {
	await import("../../stores/toast-warn.svelte.ts");
	for (let i = 0; i < 2; i++) await new Promise((r) => setTimeout(r, 0));
};

describe("toast under a modal", () => {
	// `devWarn` speaks once: the silent cases run first.
	async function warnings(run: () => Promise<void>) {
		const warn = spyOn(console, "warn").mockImplementation(() => {});
		await run();
		await tick();
		const said = warn.mock.calls.filter((c) =>
			String(c[0]).includes("under an open dialog")
		).length;
		warn.mockRestore();
		return said;
	}

	it("is silent about a toast older than the modal, and with a Toaster", async () => {
		expect(
			await warnings(async () => {
				const screen = render(Harness, {});
				toast.show("Saved", { duration: 0 });
				await tick();
				await screen.rerender({ open: true });
			})
		).toBe(0);
		expect(
			await warnings(async () => {
				render(Harness, { open: true, toaster: true });
				await tick();
				toast.show("Copied", { duration: 0 });
			})
		).toBe(0);
	});

	it("warns about one born while the modal is open, updated by id included", async () => {
		expect(
			await warnings(async () => {
				const screen = render(Harness, {});
				toast.show("Sending", { id: "s", duration: 0 });
				await tick();
				await screen.rerender({ open: true });
				await tick();
				toast.success("Sent", { id: "s", duration: 0 });
			})
		).toBe(1);
	});
});
