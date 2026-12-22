import { describe, expect, it } from "bun:test";
import { flushSync } from "svelte";
import { render } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import type { StepForm } from "./step-form.svelte.ts";
import Harness from "./step-wizard.test.svelte";

describe("StepWizard reviewExtra (#2367)", () => {
	it("sits below the rows, only on the review, and follows the answers", async () => {
		const screen = render(Harness, {
			options: { steps: [{ id: "qty", label: "Qty", kind: "number" }] },
		});
		const form = screen.exports.form as StepForm;
		const extra = () => screen.container.querySelector(".total");
		expect(extra()).toBeNull();
		form.setValue("qty", "2");
		form.jumpTo("review");
		flushSync();
		expect(extra()?.textContent).toBe("Total: 2");
		expect(screen.container.querySelector(".ca-step-wizard__rows")!.nextElementSibling).toBe(
			extra()
		);
		form.setValue("qty", "3");
		flushSync();
		expect(extra()?.textContent).toBe("Total: 3");
	});
});
