import { describe, expect, it } from "bun:test";
import { createRawSnippet } from "svelte";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Badge from "./Badge.svelte";

// DOM layer (#1354; the browser half went with Playwright, #1769); sizes, computed colours and contrast are checked by hand in a browser.
const child = createRawSnippet(() => ({ render: () => `<button type="button">Inbox</button>` }));

describe("Badge", () => {
	it("renders the count as a status next to its children", async () => {
		const screen = render(Badge, { count: 5, children: child });
		expect(screen.getByRole("button", { name: "Inbox" })).toBeTruthy();
		const status = screen.getByRole("status", { name: "5 notifications" });
		expect(status.textContent).toContain("5");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("hides the badge when count is 0", () => {
		const screen = render(Badge, { count: 0, children: child });
		expect(screen.queryByRole("status")).toBeNull();
	});

	it("hides the badge when neither count nor dot is set", () => {
		const screen = render(Badge, { children: child });
		expect(screen.queryByRole("status")).toBeNull();
	});

	it("caps counts above 99 at '99+' but keeps the real count in the label", () => {
		const screen = render(Badge, { count: 150, children: child });
		expect(screen.getByRole("status", { name: "150 notifications" }).textContent).toContain("99+");
	});

	it("max moves the cap: 12 with max 9 reads 9+, 9 stays 9", () => {
		const capped = render(Badge, { count: 12, max: 9, children: child });
		expect(capped.getByRole("status", { name: "12 notifications" }).textContent).toContain("9+");
		capped.unmount();
		const exact = render(Badge, { count: 9, max: 9, children: child });
		const text = exact.getByRole("status").textContent ?? "";
		expect(text).toContain("9");
		expect(text).not.toContain("9+");
	});

	it("shows 99 as-is", () => {
		const screen = render(Badge, { count: 99, children: child });
		const text = screen.getByRole("status").textContent ?? "";
		expect(text).toContain("99");
		expect(text).not.toContain("99+");
	});

	it("dot renders an empty 'New' status even without a count", async () => {
		const screen = render(Badge, { dot: true, children: child });
		const status = screen.getByRole("status", { name: "New" });
		expect(status.childElementCount).toBe(0);
		expect(status.textContent?.trim()).toBe("");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("dot wins over count (no number rendered)", () => {
		const screen = render(Badge, { dot: true, count: 7, children: child });
		expect(screen.getByRole("status", { name: "New" }).textContent?.trim()).toBe("");
	});

	it.each(["brand", "success", "error", "warning"] as const)(
		"color %s passes axe",
		async (color) => {
			const screen = render(Badge, { count: 3, color, children: child });
			expect(screen.getByRole("status").classList.contains(`ca-badge--${color}`)).toBe(true);
			expect(await checkA11y(screen.container)).toHaveNoViolations();
		}
	);

	describe("inline tone pill", () => {
		const text = createRawSnippet(() => ({ render: () => `<span>Overdue</span>` }));

		it("renders its children as the label, in flow, without a corner anchor", async () => {
			const screen = render(Badge, { tone: "danger", subtle: true, dot: true, children: text });
			const pill = screen.getByText("Overdue").closest(".ca-badge") as HTMLElement;
			expect(pill.classList.contains("ca-badge--inline")).toBe(true);
			expect(pill.querySelector(".ca-badge__dot")).not.toBeNull();
			expect(await checkA11y(screen.container)).toHaveNoViolations();
		});

		it('tone="custom" marks the pill custom and inline (#684)', async () => {
			const solid = render(Badge, { tone: "custom", color: "#7c3aed", children: text });
			const pill = solid.container.querySelector(".ca-badge") as HTMLElement;
			expect(pill.classList.contains("ca-badge--custom")).toBe(true);
			expect(pill.classList.contains("ca-badge--inline")).toBe(true);
			expect(await checkA11y(solid.container)).toHaveNoViolations();
		});

		it("keeps the anchored badge (no inline class) when tone is not set", () => {
			const screen = render(Badge, { count: 2, children: child });
			const status = screen.getByRole("status", { name: "2 notifications" });
			expect(status.classList.contains("ca-badge--inline")).toBe(false);
		});
	});
});

describe("Badge count change", () => {
	it("pops a badge that appears after mount", async () => {
		const screen = render(Badge, { count: 0, children: child });
		await screen.rerender({ count: 1 });
		expect(screen.container.querySelector(".ca-badge__label")?.hasAttribute("data-new")).toBe(true);
	});

	it("pops on a new count, never on the first render", async () => {
		const screen = render(Badge, { count: 2, children: child });
		const label = () => screen.container.querySelector(".ca-badge__label");
		const before = label();
		expect(before?.hasAttribute("data-new")).toBe(false);
		await screen.rerender({ count: 3 });
		expect(label()?.textContent).toBe("3");
		expect(label()).not.toBe(before);
		expect(label()?.hasAttribute("data-new")).toBe(true);
		await screen.rerender({ count: 2 });
		expect(label()?.hasAttribute("data-new")).toBe(true);
	});
});
