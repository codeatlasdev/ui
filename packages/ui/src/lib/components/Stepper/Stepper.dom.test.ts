import { describe, expect, it } from "bun:test";
import { stubPopoverApi } from "../../../../tests/_helpers/dom-layer/popover.ts";
import {
	allByRole,
	byRole,
	checkA11y,
	click,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Stepper from "./Stepper.svelte";
import Explainer from "./StepperExplainer.test.svelte";

stubPopoverApi();

const steps = [{ label: "Plan" }, { label: "Discount" }, { label: "Review" }];

describe("Stepper readonly (#1824)", () => {
	it("is a list with no interactive element, and names every step", async () => {
		const { container } = render(Stepper, { steps, current: 1, readonly: true });
		expect(container.querySelectorAll("button, [tabindex], a[href]")).toHaveLength(0);
		const items = [...container.querySelectorAll<HTMLElement>(".ca-stepper__step")];
		expect(items.map((li) => li.querySelector(".ca-sr-only")?.textContent)).toEqual([
			"Step 1: Plan (done)",
			"Step 2: Discount",
			"Step 3: Review",
		]);
		expect(items.map((li) => li.getAttribute("aria-current"))).toEqual([null, "step", null]);
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});

describe("Stepper explainer (#1839)", () => {
	it("current null: numbered steps, none done or current", async () => {
		const { container } = render(Explainer, {});
		const items = [...container.querySelectorAll<HTMLElement>(".ca-stepper__step")];
		expect(items.map((li) => li.querySelector(".ca-stepper__bubble")?.textContent)).toEqual([
			"1",
			"2",
			"3",
		]);
		expect(
			container.querySelector(".ca-stepper__step--done, .ca-stepper__step--active")
		).toBeNull();
		expect(container.querySelector("[aria-current]")).toBeNull();
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});

describe("Stepper compact jump (#1824)", () => {
	it("goes back to a done step from the menu; a later step is disabled", async () => {
		const picked: number[] = [];
		const { container } = render(Stepper, {
			steps,
			current: 2,
			orientation: "compact",
			onselect: (i: number) => picked.push(i),
		});
		await click(byRole(container, "button", { name: "Review" }));
		const items = await until(() => {
			const all = allByRole(document.body, "menuitem");
			return all.length ? all : undefined;
		});
		expect(items.map((m) => m.getAttribute("aria-disabled") === "true")).toEqual([
			false,
			false,
			false,
		]);
		await click(items[0]);
		expect(picked).toEqual([0]);
		expect(container.querySelector(".ca-stepper__count")?.textContent).toBe("Step 1 of 3");
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("disables the steps after the current one", async () => {
		const { container } = render(Stepper, { steps, current: 0, orientation: "compact" });
		await click(byRole(container, "button", { name: "Plan" }));
		const items = await until(() => {
			const all = allByRole(document.body, "menuitem");
			return all.length ? all : undefined;
		});
		expect(items.map((m) => m.getAttribute("aria-disabled") === "true")).toEqual([
			false,
			true,
			true,
		]);
	});
});
