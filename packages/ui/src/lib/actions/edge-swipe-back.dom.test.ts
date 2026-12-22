import { afterAll, beforeAll, describe, expect, it, mock } from "bun:test";
import { edgeSwipeBack } from "./edge-swipe-back.js";

// #2339: `--ca-swipe-progress` saturates at a third of the width; the page needs the finger's real travel.
const match = window.matchMedia;
beforeAll(() => {
	window.matchMedia = ((query: string) =>
		query.includes("standalone")
			? { matches: true }
			: match.call(window, query)) as typeof matchMedia;
});
afterAll(() => {
	window.matchMedia = match;
});

function drag(direction: "ltr" | "rtl") {
	const node = document.body.appendChild(document.createElement("div"));
	node.style.direction = direction;
	const onback = mock();
	const destroy = edgeSwipeBack({ onback })(node);
	const strip = node.querySelector("[data-ca-edge-swipe]") as HTMLElement;
	const fire = (type: string, x: number) =>
		strip.dispatchEvent(
			new PointerEvent(type, {
				bubbles: true,
				pointerId: 1,
				pointerType: "touch",
				isPrimary: true,
				clientX: x,
			})
		);
	const offset = () => node.style.getPropertyValue("--ca-swipe-offset");
	return { fire, offset, onback, destroy };
}

describe("edgeSwipeBack offset", () => {
	it("follows the finger past the commit distance, up to the viewport", () => {
		const { fire, offset, onback, destroy } = drag("ltr");
		fire("pointerdown", 0);
		fire("pointermove", 900);
		expect(offset()).toBe("900px");
		fire("pointermove", 5000);
		expect(offset()).toBe(`${innerWidth}px`);
		fire("pointerup", 900);
		expect(offset()).toBe("");
		expect(onback).toHaveBeenCalledTimes(1);
		destroy?.();
	});

	it("is negative in RTL and goes away on cancel", () => {
		const { fire, offset, onback, destroy } = drag("rtl");
		fire("pointerdown", 1000);
		fire("pointermove", 800);
		expect(offset()).toBe("-200px");
		fire("pointercancel", 800);
		expect(offset()).toBe("");
		expect(onback).not.toHaveBeenCalled();
		destroy?.();
	});
});
