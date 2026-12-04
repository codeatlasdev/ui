import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { reduceMotion, resetMedia, touchScreen } from "../../../../tests/media";
import { settled } from "../../../../tests/settled";
import { touchDrag } from "../../../../tests/touch";
import { viewport } from "../../stores/viewport.svelte.js";
import Harness from "./PullToRefresh.test.svelte";

// #1106: pull down at the top of the list with a finger to refresh; a button for every other pointer.
const root = () => document.querySelector<HTMLElement>('[data-testid="ptr"]') as HTMLElement;
const pull = async (distance: number, at = 24) => {
	const r = root().getBoundingClientRect();
	const x = r.left + r.width / 2;
	await touchDrag({ x, y: r.top + at }, { x, y: r.top + at + distance });
};

afterEach(resetMedia);

describe("PullToRefresh (#1106)", () => {
	beforeEach(touchScreen);

	it("an 80px finger pull at the top calls onrefresh once", async () => {
		const onrefresh = vi.fn();
		await render(Harness, { onrefresh });
		await settled();
		await pull(80);
		expect(onrefresh).toHaveBeenCalledOnce();
	});

	it("a 60px pull springs back without refreshing", async () => {
		const onrefresh = vi.fn();
		await render(Harness, { onrefresh });
		await settled();
		await pull(60);
		expect(onrefresh).not.toHaveBeenCalled();
		expect(root().getAttribute("aria-busy")).toBeNull();
	});

	it("a mostly sideways drag with some downward drift is not a pull", async () => {
		const onrefresh = vi.fn();
		await render(Harness, { onrefresh });
		await settled();
		const r = root().getBoundingClientRect();
		await touchDrag({ x: r.left + 10, y: r.top + 20 }, { x: r.left + 310, y: r.top + 120 });
		expect(onrefresh).not.toHaveBeenCalled();
	});

	it("does nothing while the list is scrolled", async () => {
		const onrefresh = vi.fn();
		await render(Harness, { onrefresh });
		root().scrollTop = 40;
		await settled();
		await pull(120);
		expect(onrefresh).not.toHaveBeenCalled();
	});

	it("does nothing with the on-screen keyboard open", async () => {
		const vv = Object.assign(new EventTarget(), { height: 0, offsetTop: 0, scale: 1 });
		Object.defineProperty(window, "visualViewport", { configurable: true, get: () => vv });
		viewport.init()(); // detach from the real visual viewport an earlier render started
		const stop = viewport.init();
		try {
			vv.height = document.documentElement.clientHeight - 300;
			vv.dispatchEvent(new Event("resize"));
			await vi.waitFor(() => expect(viewport.keyboardOpen).toBe(true));
			const onrefresh = vi.fn();
			await render(Harness, { onrefresh });
			await settled();
			await pull(120);
			expect(onrefresh).not.toHaveBeenCalled();
		} finally {
			stop();
			delete (window as { visualViewport?: unknown }).visualViewport;
		}
	});

	it("a mouse drag never pulls", async () => {
		const onrefresh = vi.fn();
		await render(Harness, { onrefresh });
		const r = root().getBoundingClientRect();
		const ev = (type: string, y: number) =>
			root().dispatchEvent(
				new PointerEvent(type, {
					bubbles: true,
					pointerType: "mouse",
					isPrimary: true,
					clientX: r.left + 40,
					clientY: y,
				})
			);
		ev("pointerdown", r.top + 24);
		ev("pointermove", r.top + 90);
		ev("pointermove", r.top + 160);
		ev("pointerup", r.top + 160);
		expect(onrefresh).not.toHaveBeenCalled();
	});

	it("keeps the indicator until the onrefresh promise settles", async () => {
		const done = Promise.withResolvers<void>();
		const onrefresh = vi.fn(() => done.promise);
		await render(Harness, { onrefresh });
		await settled();
		await pull(100);
		expect(root().getAttribute("aria-busy")).toBe("true");
		expect(await checkA11y(document.body)).toHaveNoViolations();
		// A second pull while refreshing is ignored.
		await pull(100);
		expect(onrefresh).toHaveBeenCalledOnce();
		done.resolve();
		await vi.waitFor(() => expect(root().getAttribute("aria-busy")).toBeNull());
		await settled();
		expect(await checkA11y(document.body)).toHaveNoViolations();
	});

	it("a disabled list ignores the pull", async () => {
		const onrefresh = vi.fn();
		await render(Harness, { onrefresh, disabled: true });
		await settled();
		await pull(120);
		expect(onrefresh).not.toHaveBeenCalled();
	});

	it("still works under reduced motion", async () => {
		await reduceMotion();
		const onrefresh = vi.fn();
		await render(Harness, { onrefresh });
		await settled();
		await pull(90);
		expect(onrefresh).toHaveBeenCalledOnce();
	});

	it("on a touch screen the refresh button is hidden until it takes focus", async () => {
		const onrefresh = vi.fn();
		await render(Harness, { onrefresh });
		const button = page.getByRole("button", { name: "Refresh" });
		expect(button.element().closest(".ca-sr-only")).not.toBeNull();
		await userEvent.tab(); // the scrolling list itself
		await userEvent.tab();
		await expect.element(button).toHaveFocus();
		expect(button.element().closest(".ca-sr-only--focusable")?.matches(":focus-within")).toBe(true);
		await userEvent.keyboard("{Enter}");
		expect(onrefresh).toHaveBeenCalledOnce();
	});
});

describe("PullToRefresh with a fine pointer (#1106)", () => {
	it("shows a refresh button that calls onrefresh and shows progress", async () => {
		const done = Promise.withResolvers<void>();
		const onrefresh = vi.fn(() => done.promise);
		await render(Harness, { onrefresh });
		const button = page.getByRole("button", { name: "Refresh" });
		await expect.element(button).toBeVisible();
		expect(button.element().closest(".ca-sr-only")).toBeNull();
		expect(await checkA11y(document.body)).toHaveNoViolations();
		await button.click();
		expect(onrefresh).toHaveBeenCalledOnce();
		expect(root().getAttribute("aria-busy")).toBe("true");
		done.resolve();
		await vi.waitFor(() => expect(root().getAttribute("aria-busy")).toBeNull());
	});
});
