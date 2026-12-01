import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { pointer } from "../../../../tests/pointer";
import Harness from "./MessageActions.test.svelte";

const host = (c: Element, kind: "bubble" | "row") =>
	c.querySelector(kind === "bubble" ? ".ca-bubble" : ".ca-msg-row") as HTMLElement;
const bar = (c: Element) =>
	c.querySelector(".ca-bubble__actions, .ca-msg-row__actions") as HTMLElement;
const shown = (c: Element) => getComputedStyle(bar(c)).opacity === "1";
const touch = { pointerType: "touch" } as MouseEventInit;

afterEach(() => {
	vi.useRealTimers();
});

describe.each(["bubble", "row"] as const)("%s actions slot (#667)", (kind) => {
	it("is a named group inside the message, hidden until it is wanted", async () => {
		const screen = await render(Harness, { props: { kind } });
		const b = bar(screen.container);
		expect(b.getAttribute("role")).toBe("group");
		expect(b.getAttribute("aria-label")).toBe("Message actions");
		expect(host(screen.container, kind).contains(b)).toBe(true);
		expect(shown(screen.container)).toBe(false);
	});

	it("shows on hover and hides again when the pointer leaves", async () => {
		const screen = await render(Harness, { props: { kind } });
		await userEvent.hover(host(screen.container, kind));
		await expect.poll(() => shown(screen.container)).toBe(true);
		await userEvent.unhover(host(screen.container, kind));
		await expect.poll(() => shown(screen.container)).toBe(false);
	});

	it("shows when a keyboard user tabs onto an action, and every action is reachable", async () => {
		const screen = await render(Harness, { props: { kind } });
		await userEvent.tab();
		expect(document.activeElement?.textContent).toBe("Reply");
		await expect.poll(() => shown(screen.container)).toBe(true);
		await userEvent.tab();
		expect(document.activeElement?.textContent).toBe("More");
		expect(shown(screen.container)).toBe(true);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("a long press with touch opens it, and a tap elsewhere closes it", async () => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		const onreply = vi.fn();
		const screen = await render(Harness, { props: { kind, onreply } });
		const el = host(screen.container, kind);
		pointer(el, "pointerdown", touch);
		vi.advanceTimersByTime(300);
		expect(el.hasAttribute("data-actions-open")).toBe(false);
		vi.advanceTimersByTime(250);
		expect(el.hasAttribute("data-actions-open")).toBe(true);
		pointer(el, "pointerup", touch);
		// The release of the hold clicks the message: that click is eaten, so it does not also act.
		el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
		await expect.poll(() => shown(screen.container)).toBe(true);
		vi.useRealTimers();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		(screen.getByRole("button", { name: "Reply" }).element() as HTMLElement).click();
		expect(onreply).toHaveBeenCalledTimes(1);
		pointer(document.body, "pointerdown", touch);
		expect(el.hasAttribute("data-actions-open")).toBe(false);
	});

	it("a drag (a scroll) before the hold ends opens nothing", async () => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		const screen = await render(Harness, { props: { kind } });
		const el = host(screen.container, kind);
		const r = el.getBoundingClientRect();
		pointer(el, "pointerdown", touch);
		pointer(el, "pointermove", {
			...touch,
			clientX: r.left + r.width / 2,
			clientY: r.top + r.height / 2 + 40,
		});
		vi.advanceTimersByTime(1000);
		expect(el.hasAttribute("data-actions-open")).toBe(false);
	});

	it("a mouse press never opens it by holding", async () => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		const screen = await render(Harness, { props: { kind } });
		const el = host(screen.container, kind);
		pointer(el, "pointerdown");
		vi.advanceTimersByTime(1000);
		expect(el.hasAttribute("data-actions-open")).toBe(false);
	});

	it("Escape closes a long-press opening", async () => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		const screen = await render(Harness, { props: { kind } });
		const el = host(screen.container, kind);
		pointer(el, "pointerdown", touch);
		vi.advanceTimersByTime(600);
		expect(el.hasAttribute("data-actions-open")).toBe(true);
		el.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
		expect(el.hasAttribute("data-actions-open")).toBe(false);
	});

	it("renders no toolbar and no long-press state without the slot", async () => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		const screen = await render(Harness, { props: { kind, withActions: false } });
		expect(bar(screen.container)).toBeNull();
		const el = host(screen.container, kind);
		pointer(el, "pointerdown", touch);
		vi.advanceTimersByTime(1000);
		expect(el.hasAttribute("data-actions-open")).toBe(false);
	});
});
