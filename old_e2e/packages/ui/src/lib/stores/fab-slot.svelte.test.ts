import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-svelte";
import FabSlotHarness from "../components/CornerAssistant/Fab.test.svelte";
import { fabSlots } from "./fab-slot.svelte.js";

describe("useFabSlot (#1225)", () => {
	it("holds its side while mounted and frees it on unmount", async () => {
		expect(fabSlots.taken("right")).toBe(false);
		const screen = await render(FabSlotHarness, { side: "right" });
		await expect.poll(() => fabSlots.taken("right")).toBe(true);
		expect(fabSlots.taken("left")).toBe(false);
		screen.unmount();
		await expect.poll(() => fabSlots.taken("right")).toBe(false);
	});

	it("keeps the side until the last of two holders is gone", async () => {
		const a = await render(FabSlotHarness, { side: "left" });
		const b = await render(FabSlotHarness, { side: "left" });
		await expect.poll(() => fabSlots.taken("left")).toBe(true);
		a.unmount();
		await Promise.resolve();
		expect(fabSlots.taken("left")).toBe(true);
		b.unmount();
		await expect.poll(() => fabSlots.taken("left")).toBe(false);
	});
});
