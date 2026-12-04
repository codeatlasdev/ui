import { expect } from "vitest";
import { page } from "vitest/browser";
import { pageVrt } from "../../../../tests/vrt";
import Matrix from "./AppShellLayoutMatrix.test.svelte";
import { PANEL_WIDTH } from "./types";

pageVrt("AppShellLayout", Matrix, {
	// The panel width is spring-driven (JS); wait for it to reach its final value.
	desktopReady: async () => {
		const panel = page.getByRole("complementary", { name: "Section navigation" });
		await expect
			.poll(() => panel.element().getBoundingClientRect().width)
			.toBeCloseTo(PANEL_WIDTH, 0);
	},
});
