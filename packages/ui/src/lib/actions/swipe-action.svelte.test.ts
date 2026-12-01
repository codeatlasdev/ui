import { afterEach, describe, expect, it, vi } from "vitest";
import { cdp, page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import { reduceMotion, resetMedia, touchScreen } from "../../../tests/media";
import { settled } from "../../../tests/settled";
import { touchDrag } from "../../../tests/touch";
import { toast } from "../stores/toast.svelte.js";
import SwipeRow from "./SwipeRow.test.svelte";

// #1132: a row archives by a left swipe of 96px with at most 24px of vertical drift, undo within 5s,
// and the same action from a button.
const row = () => document.querySelector<HTMLElement>('[data-testid="row"]') as HTMLElement;
const swipe = async (dx: number, dy = 0) => {
	const r = row().getBoundingClientRect();
	const from = { x: r.right - 20, y: r.top + r.height / 2 };
	await touchDrag(from, { x: from.x + dx, y: from.y + dy });
};

afterEach(async () => {
	for (const t of [...toast.items]) toast.remove(t.id);
	await resetMedia();
});

describe("swipeAction (#1132)", () => {
	it("a 96px left swipe fires swipeaction with source swipe", async () => {
		await touchScreen();
		const onarchive = vi.fn();
		await render(SwipeRow, { onarchive });
		await settled();
		await swipe(-100);
		expect(onarchive).toHaveBeenCalledOnce();
		expect(onarchive.mock.calls[0][0].detail.source).toBe("swipe");
	});

	it("the row follows the finger and springs back", async () => {
		await touchScreen();
		await render(SwipeRow, {});
		await settled();
		const r = row().getBoundingClientRect();
		const from = { x: r.right - 20, y: r.top + 10 };
		const send = (
			type: "touchStart" | "touchMove" | "touchEnd",
			touchPoints: { x: number; y: number }[]
		) => cdp().send("Input.dispatchTouchEvent", { type, touchPoints });
		await send("touchStart", [from]);
		await send("touchMove", [{ x: from.x - 30, y: from.y }]);
		await send("touchMove", [{ x: from.x - 60, y: from.y }]);
		expect(getComputedStyle(row()).translate).toBe("-60px");
		await send("touchEnd", []);
		await vi.waitFor(() => expect(getComputedStyle(row()).translate).toBe("none"));
	});

	it("less than 96px does nothing", async () => {
		await touchScreen();
		const onarchive = vi.fn();
		await render(SwipeRow, { onarchive });
		await settled();
		await swipe(-80);
		expect(onarchive).not.toHaveBeenCalled();
	});

	it("a vertical drift over 24px cancels", async () => {
		await touchScreen();
		const onarchive = vi.fn();
		await render(SwipeRow, { onarchive });
		await settled();
		await swipe(-120, 40);
		expect(onarchive).not.toHaveBeenCalled();
	});

	it("a swipe to the right does nothing", async () => {
		await touchScreen();
		const onarchive = vi.fn();
		await render(SwipeRow, { onarchive });
		await settled();
		const r = row().getBoundingClientRect();
		const from = { x: r.left + 20, y: r.top + 10 };
		await touchDrag(from, { x: from.x + 150, y: from.y });
		expect(onarchive).not.toHaveBeenCalled();
	});

	it("the swipe also works under reduced motion", async () => {
		await touchScreen();
		await reduceMotion();
		const onarchive = vi.fn();
		await render(SwipeRow, { onarchive });
		await settled();
		await swipe(-110);
		expect(onarchive).toHaveBeenCalledOnce();
	});

	it("the equivalent button fires the same event with source button", async () => {
		const onarchive = vi.fn();
		await render(SwipeRow, { onarchive });
		await page.getByRole("button", { name: "Archive" }).click();
		expect(onarchive).toHaveBeenCalledOnce();
		expect(onarchive.mock.calls[0][0].detail.source).toBe("button");
		expect(await checkA11y(document.body)).toHaveNoViolations();
	});

	it("undo within the toast restores the row", async () => {
		await touchScreen();
		await render(SwipeRow, { withUndo: true });
		await settled();
		await swipe(-110);
		await expect.element(page.getByText("Archived", { exact: true })).not.toBeInTheDocument();
		expect(row().hasAttribute("hidden")).toBe(true);
		expect(toast.items).toHaveLength(1);
		toast.items[0].action?.onClick();
		await vi.waitFor(() => expect(row().hasAttribute("hidden")).toBe(false));
	});
});
