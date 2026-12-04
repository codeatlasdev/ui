import { expect } from "vitest";

/** Helpers of the Kanban drag, keyboard and announcement tests. */

export const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));
export const board = () => document.querySelector(".ca-kanban__board") as HTMLElement;
export const center = (el: HTMLElement) => {
	const r = el.getBoundingClientRect();
	return [r.left + r.width / 2, r.top + r.height / 2] as const;
};
export const live = () =>
	[...document.querySelectorAll("[data-ca-announcer]")].map((e) => e.textContent).join("|");
// announce() writes its region a frame after the call and the text outlives a test (5 s), so a read
// right after an action can see the previous test's message: wait for the one being asserted.
export const announced = (text: string) => expect.poll(live, { timeout: 30_000 }).toContain(text);
// Awaits the condition with Vitest's poll (its timeout is the test's, not a fixed deadline that a starved
// machine outruns).
export const waitFor = (fn: () => boolean) => expect.poll(fn, { timeout: 30_000 }).toBe(true);
export function pointer(
	type: string,
	x: number,
	y: number,
	target?: EventTarget,
	pointerType = "mouse"
) {
	(target ?? document).dispatchEvent(
		new PointerEvent(type, {
			bubbles: true,
			cancelable: true,
			composed: true,
			clientX: x,
			clientY: y,
			pointerId: 3,
			pointerType,
			isPrimary: true,
			button: 0,
		})
	);
}
export const press = (el: HTMLElement, k: string, init: KeyboardEventInit = {}) => {
	el.dispatchEvent(
		new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...init })
	);
	return frame();
};
