import { afterEach, describe, expect, it } from "vitest";
import { pressable } from "./pressable.js";

// #1101: a tappable element that is not a Button shrinks under the finger on a touch screen, like
// Button does, and stays still with a mouse or with reduced motion.
const real = window.matchMedia;
function media(hoverNone: boolean, reduce = false) {
	window.matchMedia = ((q: string) =>
		({
			matches: q.includes("hover: none") ? hoverNone : q.includes("reduce") ? reduce : false,
			media: q,
			addEventListener() {},
			removeEventListener() {},
		}) as unknown as MediaQueryList) as typeof window.matchMedia;
}
function mount() {
	const el = document.createElement("button");
	el.textContent = "😀";
	document.body.append(el);
	const action = pressable(el);
	return { el, action };
}
const press = (el: Element, type: string) =>
	el.dispatchEvent(new PointerEvent(type, { bubbles: true }));

afterEach(() => {
	window.matchMedia = real;
	document.body.innerHTML = "";
});

describe("pressable (#1101)", () => {
	it("scales on press and back on release on a touch screen", () => {
		media(true);
		const { el } = mount();
		press(el, "pointerdown");
		expect(el.style.scale).toBe("0.97");
		press(el, "pointerup");
		expect(el.style.scale).toBe("");
		press(el, "pointerdown");
		press(el, "pointercancel");
		expect(el.style.scale).toBe("");
	});

	it("reads --ca-press-scale", () => {
		media(true);
		const { el } = mount();
		el.style.setProperty("--ca-press-scale", "0.82");
		press(el, "pointerdown");
		expect(el.style.scale).toBe("0.82");
	});

	it("leaves the transform alone with a hovering pointer or reduced motion", () => {
		media(false);
		const mouse = mount().el;
		press(mouse, "pointerdown");
		expect(mouse.style.scale).toBe("");
		media(true, true);
		const calm = mount().el;
		press(calm, "pointerdown");
		expect(calm.style.scale).toBe("");
	});

	it("destroy removes the listeners", () => {
		media(true);
		const { el, action } = mount();
		action.destroy();
		press(el, "pointerdown");
		expect(el.style.scale).toBe("");
	});
});
