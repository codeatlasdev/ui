import { describe, expect, it } from "bun:test";
import {
	byRole,
	checkA11y,
	fill,
	press,
	render,
	until,
} from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import QtyStepper from "./QtyStepper.svelte";

describe("QtyStepper stepFrom (#2375)", () => {
	it("says the steps and where they start, never multiples", async () => {
		const { container } = render(QtyStepper, { value: 80, min: 80, multiple: 50, stepFrom: 80 });
		const field = byRole(container, "spinbutton") as HTMLInputElement;
		const hint = () =>
			document.getElementById(field.getAttribute("aria-describedby")!)?.textContent;
		expect(hint()).toBe("In steps of 50 from 80");
		await fill(field, "101");
		await press(field, "Enter");
		expect(field.value).toBe("80");
		const said = await until(() => document.querySelector("[aria-live='polite']")?.textContent);
		expect(said).toBe("Quantity 80. In steps of 50 from 80");
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});
