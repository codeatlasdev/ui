import { describe, expect, it } from "bun:test";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Stepper from "./Stepper.svelte";

const steps = [{ label: "Sent" }, { label: "Review" }, { label: "Paid" }];

describe("Stepper variants and error (#2539)", () => {
	it("a bar has a segment per step, each read out, the reached ones filled", async () => {
		const { container } = render(Stepper, { steps, current: 1, variant: "bar" } as never);
		const items = [...container.querySelectorAll("li")];
		expect(items.map((li) => li.textContent?.trim())).toEqual([
			"Step 1: Sent (done)",
			"Step 2: Review",
			"Step 3: Paid",
		]);
		expect(items[1]?.getAttribute("aria-current")).toBe("step");
		expect(container.querySelectorAll(".ca-stepper__segment--done")).toHaveLength(2);
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("the error is said on the current step only", async () => {
		const { container } = render(Stepper, {
			steps,
			current: 1,
			status: "error",
			variant: "dots",
		} as never);
		const names = [...container.querySelectorAll("button")].map((b) =>
			b.getAttribute("aria-label")
		);
		expect(names).toEqual(["Step 1: Sent (done)", "Step 2: Review, error", "Step 3: Paid"]);
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("draws the error on dots and says it in the compact line", () => {
		const dots = render(Stepper, { steps, current: 1, status: "error", variant: "dots" } as never);
		expect(dots.container.querySelector('[aria-current="step"] svg')).not.toBeNull();
		dots.unmount();
		const compact = render(Stepper, {
			steps,
			current: 1,
			status: "error",
			orientation: "compact",
			readonly: true,
		} as never);
		expect(compact.container.querySelector(".ca-stepper--error svg")).not.toBeNull();
		expect(compact.getByRole("progressbar").getAttribute("aria-label")).toBe(
			"Step 2 of 3: Review, error"
		);
	});
});
