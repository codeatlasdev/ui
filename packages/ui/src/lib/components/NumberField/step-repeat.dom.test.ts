import { afterEach, beforeEach, describe, expect, it, jest, mock } from "bun:test";
import { flushSync } from "svelte";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import NumberField from "./NumberField.svelte";

function field(props: Record<string, unknown> = {}) {
	const onsave = mock(async () => true);
	const onchange = mock();
	const view = render(NumberField, {
		label: "Qty",
		value: 1,
		onsave,
		onchange,
		...props,
	} as never);
	const plus = view.container.querySelector<HTMLButtonElement>("button[aria-label=Increase]")!;
	const input = view.container.querySelector("input")!;
	const pointer = (target: EventTarget, type: string, init: PointerEventInit = {}) => {
		target.dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0, ...init }));
		flushSync();
	};
	const click = (init: MouseEventInit = {}) => {
		plus.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1, ...init }));
		flushSync();
	};
	const value = () => Number(input.value);
	return { ...view, plus, input, onsave, pointer, click, value };
}

const wait = (ms: number) => {
	jest.advanceTimersByTime(ms);
	flushSync();
};

describe("NumberField step buttons (#2841)", () => {
	beforeEach(() => void jest.useFakeTimers());
	afterEach(() => void jest.useRealTimers());

	it("repeats while held and saves once, after release", () => {
		const f = field();
		f.pointer(f.plus, "pointerdown");
		wait(2000);
		expect(f.value()).toBeGreaterThan(10);
		expect(f.onsave).not.toHaveBeenCalled();
		const held = f.value();
		f.pointer(window, "pointerup");
		f.click();
		wait(1000);
		expect(f.value()).toBe(held);
		expect(f.onsave).toHaveBeenCalledTimes(1);
	});

	it("steps once on a tap", () => {
		const f = field();
		f.pointer(f.plus, "pointerdown");
		wait(100);
		f.pointer(window, "pointerup");
		f.click();
		wait(1000);
		expect(f.value()).toBe(2);
		expect(f.onsave).toHaveBeenCalledTimes(1);
	});

	for (const stop of ["pointercancel", "pointerleave"])
		it(`stops on ${stop}`, () => {
			const f = field();
			f.pointer(f.plus, "pointerdown");
			f.pointer(stop === "pointerleave" ? f.plus : window, stop);
			wait(2000);
			expect(f.value()).toBe(1);
		});

	it("stops at the limit", () => {
		const f = field({ max: 4 });
		f.pointer(f.plus, "pointerdown");
		wait(2000);
		expect(f.value()).toBe(4);
		f.pointer(window, "pointerup");
		expect(f.onsave).toHaveBeenCalledTimes(1);
	});

	for (const locale of [undefined, "pt-BR"])
		it(`takes the large step with Shift and Page Up (${locale ?? "native"})`, async () => {
			const f = field({ locale });
			const key = (name: string, shiftKey = false) => {
				f.input.dispatchEvent(
					new KeyboardEvent("keydown", { key: name, shiftKey, bubbles: true, cancelable: true })
				);
				flushSync();
			};
			key("ArrowUp", true);
			expect(f.value()).toBe(11);
			key("PageUp");
			expect(f.value()).toBe(21);
			key("PageDown");
			f.click({ shiftKey: true });
			expect(f.value()).toBe(21);
			jest.useRealTimers();
			expect(await checkA11y(f.container)).toHaveNoViolations();
		});
});
