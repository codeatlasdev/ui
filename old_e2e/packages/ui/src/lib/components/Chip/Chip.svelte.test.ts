import { Star } from "@lucide/svelte";
import { describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { q } from "../../../../tests/dom";
import Chip from "./Chip.svelte";

describe("Chip", () => {
	it("deletable non-interactive chip passes axe and the delete is keyboard reachable", async () => {
		const ondelete = vi.fn();
		const screen = await render(Chip, { label: "Design", deletable: true, ondelete });
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		await userEvent.tab();
		await expect.element(screen.getByRole("button", { name: "Remove Design" })).toHaveFocus();
		await userEvent.keyboard("{Enter}");
		expect(ondelete).toHaveBeenCalledOnce();
	});

	it.each(["default", "success", "error", "warning", "info", "brand"] as const)(
		"variant %s passes axe",
		async (variant) => {
			const screen = await render(Chip, { label: "Tag", variant });
			expect(await checkA11y(screen.container)).toHaveNoViolations();
		}
	);

	it("size sm is smaller than md", async () => {
		const sm = await render(Chip, { label: "Tag", size: "sm" });
		const md = await render(Chip, { label: "Tag", size: "md" });
		const h = (c: HTMLElement) => q(c, ".ca-chip").getBoundingClientRect().height;
		expect(h(sm.container)).toBeLessThan(h(md.container));
	});

	// #1340: a long label in a narrow flex cell wrapped to two lines and spilled out of the 20px pill.
	// #1619: the pill now grows with the wrapped label instead of ending it with an ellipsis.
	it.each(["sm", "md"] as const)(
		"size %s wraps a long label inside a narrow cell and the chip grows around it",
		async (size) => {
			const screen = await render(Chip, {
				size,
				label: "Pareamento falhou (QR esgotado, recusado ou cancelado)",
			});
			const cell = screen.container as HTMLElement;
			cell.style.cssText = "display:flex;flex-wrap:wrap;width:201px";
			const chip = q(cell, ".ca-chip");
			const label = q(cell, ".ca-chip__label");
			const range = document.createRange();
			range.selectNodeContents(label);
			const lines = new Set([...range.getClientRects()].map((r) => Math.round(r.top)));
			expect(lines.size).toBeGreaterThan(1);
			const box = chip.getBoundingClientRect();
			expect(box.right).toBeLessThanOrEqual(cell.getBoundingClientRect().right + 0.5);
			for (const r of range.getClientRects()) {
				expect(r.bottom).toBeLessThanOrEqual(box.bottom + 0.5);
				expect(r.top).toBeGreaterThanOrEqual(box.top - 0.5);
			}
			expect(label.scrollWidth).toBeLessThanOrEqual(label.clientWidth);
		}
	);
});

// Contrast of the states the DOM layer checks without it (static, interactive, selected, with an icon): axe `color-contrast` needs real paint.
describe("Chip contrast", () => {
	it("static, interactive, selected and icon chips pass axe with contrast", async () => {
		const states = [
			{ label: "Design" },
			{ label: "Design", onclick: () => {} },
			{ label: "Design", onclick: () => {}, selected: true },
			{ label: "Fav", icon: Star },
			{ label: "Design", deletable: true, ondelete: () => {} },
		];
		for (const props of states) {
			const screen = await render(Chip, props);
			await expect.element(screen.getByText(props.label)).toBeVisible();
			expect(
				await checkA11y(screen.container),
				JSON.stringify(Object.keys(props))
			).toHaveNoViolations();
			screen.unmount();
		}
	});
});
