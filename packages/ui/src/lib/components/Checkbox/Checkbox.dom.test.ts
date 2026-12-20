import { describe, expect, it, mock } from "bun:test";
import { q } from "../../../../tests/_helpers/dom";
import { checkA11y, click, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import CheckboxHarness from "./CheckboxHarness.test.svelte";

// DOM layer (#1354; the browser half went with Playwright, #1769); Space activation is native browser behaviour and is checked by hand in a browser.
const bound = (c: HTMLElement) => q(c, '[data-testid="bound"]').textContent;

describe("Checkbox", () => {
	it("label names the checkbox; a click toggles aria-checked and the bound value", async () => {
		const screen = render(CheckboxHarness, { label: "I accept the terms" });
		const box = screen.getByRole("checkbox", { name: "I accept the terms" });
		expect(box.getAttribute("aria-checked")).toBe("false");
		expect(await checkA11y(screen.container)).toHaveNoViolations();

		await click(box);
		expect(box.getAttribute("aria-checked")).toBe("true");
		expect(bound(screen.container)).toBe("true");
		expect(await checkA11y(screen.container)).toHaveNoViolations();

		await click(box);
		expect(box.getAttribute("aria-checked")).toBe("false");
		expect(bound(screen.container)).toBe("false");
	});

	it("clicking the label toggles and calls onchange", async () => {
		const onchange = mock();
		const screen = render(CheckboxHarness, { label: "Newsletter", onchange });
		await click(screen.getByText("Newsletter"));
		expect(onchange.mock.calls[0][0]).toBe(true);
		expect(onchange.mock.calls[0][1]).toBeInstanceOf(Event);
		expect((screen.getByRole("checkbox", { name: "Newsletter" }) as HTMLInputElement).checked).toBe(
			true
		);
	});

	it("indeterminate is exposed as aria-checked=mixed", async () => {
		const screen = render(CheckboxHarness, { label: "All", indeterminate: true });
		expect(screen.getByRole("checkbox", { name: "All" }).getAttribute("aria-checked")).toBe(
			"mixed"
		);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("disabled does not toggle", async () => {
		const onchange = mock();
		const screen = render(CheckboxHarness, { label: "Locked", disabled: true, onchange });
		const box = screen.getByRole("checkbox", { name: "Locked" }) as HTMLInputElement;
		expect(box.disabled).toBe(true);
		await click(box);
		expect(onchange).not.toHaveBeenCalled();
		expect(box.getAttribute("aria-checked")).toBe("false");
	});

	it("forwards data-*, onclick (Shift) and the change event to the input", async () => {
		let shift = false;
		const onclick = mock((e: MouseEvent) => (shift = e.shiftKey));
		const onchange = mock();
		const screen = render(CheckboxHarness, {
			"aria-label": "Select row",
			"data-testid": "select",
			onclick,
			onchange,
		});
		const box = q<HTMLInputElement>(screen.container, '[data-testid="select"]');
		expect(box.getAttribute("type")).toBe("checkbox");
		box.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, shiftKey: true }));
		expect(onclick).toHaveBeenCalledTimes(1);
		expect(onchange).toHaveBeenCalledTimes(1);
		const [checked, event] = onchange.mock.calls[0];
		expect(checked).toBe(true);
		expect((event as Event).type).toBe("change");
		expect(shift).toBe(true);
	});

	it("ref receives the input element", () => {
		const screen = render(CheckboxHarness, { "aria-label": "Pick" });
		expect(q(screen.container, '[data-testid="ref-tag"]').textContent).toBe("INPUT");
	});

	it("keeps a caller's id and the label follows it (#1313)", async () => {
		const screen = render(CheckboxHarness, { id: "terms", label: "I accept" });
		const box = screen.getByRole("checkbox", { name: "I accept" }) as HTMLInputElement;
		expect(box.getAttribute("id")).toBe("terms");
		expect(screen.container.querySelector("label")?.getAttribute("for")).toBe("terms");
		await click(screen.getByText("I accept"));
		expect(box.checked).toBe(true);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});
