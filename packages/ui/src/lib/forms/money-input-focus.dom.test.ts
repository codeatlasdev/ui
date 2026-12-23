import { afterEach, describe, expect, it } from "bun:test";
import { flushSync } from "svelte";
import { render } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import MoneyInput from "./MoneyInput.svelte";

const selected = (el: HTMLInputElement) =>
	el.value.slice(el.selectionStart ?? 0, el.selectionEnd ?? 0);
function setup(props: Record<string, unknown> = {}) {
	const { container } = render(MoneyInput, { label: "Balance", value: 84356, ...props });
	const input = container.querySelector("input") as HTMLInputElement;
	flushSync();
	input.setSelectionRange(input.value.length, input.value.length);
	return input;
}
afterEach(() => (document.activeElement as HTMLElement | null)?.blur());

// #2533: 843,56 plus a typed 5 became 8.435,65, because the caret waited at the end of the saved amount.
describe.each(["fill", "typed"] as const)("MoneyInput focus, entry=%s (#2533)", (entry) => {
	it("selects a saved amount when focus arrives without a pointer, as Tab does", () => {
		const input = setup({ entry });
		input.focus();
		expect(selected(input)).toBe(input.value);
	});

	it("keeps the caret a press placed", () => {
		const input = setup({ entry });
		input.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
		input.focus();
		expect(selected(input)).toBe("");
	});

	it("keeps the caret when the window comes back to a field being edited", () => {
		const input = setup({ entry });
		input.focus();
		input.setSelectionRange(2, 2);
		// Leaving the window blurs the field, which stays the document's active element.
		input.dispatchEvent(new FocusEvent("blur"));
		input.dispatchEvent(new FocusEvent("focus"));
		expect(selected(input)).toBe("");
	});
});

describe("MoneyInput props (#2533)", () => {
	it("hands hideLabel and onfocus to its text field", () => {
		let focused = 0;
		const input = setup({ hideLabel: true, onfocus: () => focused++ });
		input.focus();
		expect(focused).toBe(1);
		expect(input.labels?.[0]?.className).toContain("ca-sr-only");
	});
});
