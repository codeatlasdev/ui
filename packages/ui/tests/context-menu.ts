import { expect } from "vitest";
import { type Locator, page } from "vitest/browser";
import { checkA11y } from "./a11y";
import { settled } from "./settled";

/** The `data-testid="area"` region the context-menu harnesses open their menu on. */
export const area = () => page.getByTestId("area");
export const menu = () => document.querySelector('[role="menu"]') as HTMLElement;

export function fire(target: Element, type: string, init: PointerEventInit & MouseEventInit = {}) {
	const Ctor = type.startsWith("pointer") ? PointerEvent : MouseEvent;
	const e = new Ctor(type, { bubbles: true, cancelable: true, ...init });
	target.dispatchEvent(e);
	return e;
}

/** A `contextmenu` event `x`,`y` inside the area: where it landed, and the event (to read `defaultPrevented`). */
export const rightClick = (x: number, y: number) => {
	const el = area().element();
	const r = el.getBoundingClientRect();
	const e = fire(el, "contextmenu", { clientX: r.left + x, clientY: r.top + y });
	return { x: r.left + x, y: r.top + y, e };
};

/** A right-click at the pointer opens the menu there on `first`, cancels the native menu, and passes axe. */
export async function expectOpensAtPointer(first: Locator) {
	await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
	const p = rightClick(60, 40);
	expect(p.e.defaultPrevented).toBe(true);
	await expect.element(page.getByRole("menu")).toBeVisible();
	await expect.element(first).toHaveFocus();
	await settled();
	const r = menu().getBoundingClientRect();
	expect(Math.abs(r.left - p.x)).toBeLessThan(2);
	expect(r.top).toBeGreaterThanOrEqual(p.y - 1);
	expect(r.top).toBeLessThan(p.y + 12);
	expect(await checkA11y(menu())).toHaveNoViolations();
}
