import { afterEach, describe, expect, it, mock, spyOn } from "bun:test";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { barInsets } from "../../stores/bar-insets.svelte.js";
import MessageComposer from "./MessageComposer.svelte";

afterEach(() => mock.restore());

// #2613: what floats over the page (toasts, the assistant, a window) must start above the composer.
describe("MessageComposer as a bottom bar", () => {
	it("adds its height to the floating clearance while it rests on the bottom edge", () => {
		const vh = () => document.documentElement.clientHeight;
		spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
			return this.classList.contains("ca-composer")
				? new DOMRect(0, vh() - 60, 390, 60)
				: new DOMRect(0, 0, 0, 0);
		});
		const real = window.getComputedStyle.bind(window);
		spyOn(window, "getComputedStyle").mockImplementation((e, p) => {
			const s = real(e, p);
			if (!(e as Element).classList.contains("ca-composer")) return s;
			return { display: "flex", position: "relative", getPropertyValue: () => "" } as never;
		});
		const screen = render(MessageComposer, {} as never);
		barInsets.measure();
		expect(barInsets.floatBottom).toBe(60);
		// A sticky or in-flow composer pads nothing.
		expect(barInsets.bottom).toBe(0);
		screen.unmount();
		expect(barInsets.floatBottom).toBe(0);
	});
});
