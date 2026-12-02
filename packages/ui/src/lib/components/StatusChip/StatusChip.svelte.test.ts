import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import StatusChip from "./StatusChip.svelte";

describe("StatusChip", () => {
	// #1232: a long label in a narrow flex cell wrapped to a second line and spilled out of the fixed-height pill.
	// #1619: the pill now grows with the wrapped label instead of ending it with an ellipsis.
	it("wraps a long label inside a narrow flex cell and the pill grows around it", async () => {
		const screen = await render(StatusChip, {
			status: "success",
			label: "Running healthy (2 restarts)",
		});
		const cell = screen.container as HTMLElement;
		cell.style.cssText = "display:flex;width:110px";
		const chip = screen.getByRole("status").element() as HTMLElement;
		const text = [...chip.querySelectorAll("*"), chip]
			.flatMap((el) => [...el.childNodes])
			.find((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim()) as Text;
		const range = document.createRange();
		range.selectNodeContents(text);
		const lines = new Set([...range.getClientRects()].map((r) => Math.round(r.top)));
		expect(lines.size).toBeGreaterThan(1);
		const box = chip.getBoundingClientRect();
		expect(box.right).toBeLessThanOrEqual(cell.getBoundingClientRect().right + 0.5);
		for (const r of range.getClientRects()) {
			expect(r.bottom).toBeLessThanOrEqual(box.bottom + 0.5);
			expect(r.top).toBeGreaterThanOrEqual(box.top - 0.5);
		}
		const label = chip.querySelector(".ca-status-chip__label") as HTMLElement;
		expect(label.scrollWidth).toBeLessThanOrEqual(label.clientWidth);
	});
});

// Contrast of every status (the DOM layer checks roles and classes without it).
describe("StatusChip contrast", () => {
	it.each(["success", "warning", "error", "info", "neutral"] as const)(
		"status %s is visible and passes axe with contrast",
		async (status) => {
			const screen = await render(StatusChip, { status, label: `Status ${status}` });
			await expect.element(screen.getByRole("status")).toBeVisible();
			expect(await checkA11y(screen.container)).toHaveNoViolations();
		}
	);
});
