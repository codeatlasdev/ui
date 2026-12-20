import { describe, expect, it, mock } from "bun:test";
import { Star } from "@lucide/svelte";
import {
	checkA11y,
	click,
	press,
	render,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Chip from "./Chip.svelte";

// DOM layer (#1354; the browser half went with Playwright, #1769); sizes, one-line ellipsis and Tab focus are checked by hand in a browser.
describe("Chip", () => {
	it("static chip renders its label with no button role", async () => {
		const screen = render(Chip, { label: "Design" });
		expect(screen.getByText("Design")).toBeTruthy();
		expect(screen.queryByRole("button")).toBeNull();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("onclick makes it a focusable toggle button with aria-pressed", async () => {
		const onclick = mock();
		const screen = render(Chip, { label: "Design", onclick });
		const chip = screen.getByRole("button", { name: "Design" });
		expect(chip.getAttribute("tabindex")).toBe("0");
		expect(chip.getAttribute("aria-pressed")).toBe("false");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		await click(chip);
		expect(onclick).toHaveBeenCalledTimes(1);
	});

	it("selected reflects aria-pressed=true", async () => {
		const screen = render(Chip, { label: "Design", onclick: () => {}, selected: true });
		expect(screen.getByRole("button", { name: "Design" }).getAttribute("aria-pressed")).toBe(
			"true"
		);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("Enter and Space activate an interactive chip", async () => {
		const onclick = mock();
		const screen = render(Chip, { label: "Design", onclick });
		const chip = screen.getByRole("button", { name: "Design" });
		await press(chip, "Enter");
		expect(onclick).toHaveBeenCalledTimes(1);
		await press(chip, " ");
		expect(onclick).toHaveBeenCalledTimes(2);
		await press(chip, "a");
		expect(onclick).toHaveBeenCalledTimes(2);
	});

	it("deletable renders a labelled remove button that calls ondelete only", async () => {
		const ondelete = mock();
		const onclick = mock();
		const screen = render(Chip, { label: "Design", deletable: true, ondelete, onclick });
		await click(screen.getByRole("button", { name: "Remove Design", exact: true }));
		expect(ondelete).toHaveBeenCalledTimes(1);
		expect(onclick).not.toHaveBeenCalled();
	});

	it("deletable non-interactive chip passes axe and the remove button is a real button", async () => {
		const screen = render(Chip, { label: "Design", deletable: true, ondelete: () => {} });
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		const remove = screen.getByRole("button", { name: "Remove Design", exact: true });
		expect(remove.tagName).toBe("BUTTON");
		expect(remove.tabIndex).toBeGreaterThanOrEqual(0);
	});

	it("does not render a remove button unless deletable", () => {
		const screen = render(Chip, { label: "Design", ondelete: () => {} });
		expect(screen.queryByRole("button")).toBeNull();
	});

	it("renders a decorative icon", async () => {
		const screen = render(Chip, { label: "Fav", icon: Star });
		const icon = screen.container.querySelector(".ca-chip__icon");
		expect(icon?.getAttribute("aria-hidden")).toBe("true");
		expect(icon?.querySelector("svg")).not.toBeNull();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it.each(["default", "success", "error", "warning", "info", "brand"] as const)(
		"variant %s passes axe",
		async (variant) => {
			const screen = render(Chip, { label: "Tag", variant });
			expect(await checkA11y(screen.container)).toHaveNoViolations();
		}
	);
});
