import { describe, expect, it } from "bun:test";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import StatusChip from "./StatusChip.svelte";

describe("StatusChip", () => {
	it.each(["success", "warning", "error", "info", "neutral"] as const)(
		"status %s exposes its label as a status and passes axe",
		async (status) => {
			const screen = render(StatusChip, { status, label: `Status ${status}` });
			const chip = screen.getByRole("status");
			expect(chip.textContent).toContain(`Status ${status}`);
			expect(chip.classList.contains(`ca-status-chip--${status}`)).toBe(true);
			expect(await checkA11y(screen.container)).toHaveNoViolations();
		}
	);

	it("merges a custom class", () => {
		const screen = render(StatusChip, { status: "info", label: "X", class: "custom" });
		expect(screen.getByRole("status").classList.contains("custom")).toBe(true);
	});
});
