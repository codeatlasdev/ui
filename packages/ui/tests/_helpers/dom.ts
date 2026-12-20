import { expect } from "bun:test";

/** `container.querySelector` that fails the test with the selector instead of returning null. */
export function q<T extends Element = HTMLElement>(root: ParentNode, selector: string): T {
	const el = root.querySelector<T>(selector);
	if (!el) throw new Error(`No element matches "${selector}"`);
	return el;
}

/** Resolves on the next animation frame. */
export const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));

/** Dispatches a `keydown` of `k` on `el`, then waits `frames` animation frames for the component to react. */
export const key = async (el: Element, k: string, init: KeyboardEventInit = {}, frames = 1) => {
	el.dispatchEvent(
		new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...init })
	);
	for (let i = 0; i < frames; i++) await frame();
};

/** The text of every live-region announcement (`announce()`), joined with `|`. */
export const live = () =>
	Array.from(document.querySelectorAll("[data-ca-announcer]"))
		.map((el) => el.textContent)
		.join("|");

/** Lookups assert that the element exists, so a missing one is a failed expectation, not a TypeError. */
export const found = <T extends Element>(el: T | null | undefined, what: string): T => {
	expect(el, what).toBeTruthy();
	return el as T;
};
