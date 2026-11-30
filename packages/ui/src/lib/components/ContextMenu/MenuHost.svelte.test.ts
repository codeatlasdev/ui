import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { settled } from "../../../../tests/settled";
import Harness from "./MenuHost.test.svelte";

const area = () => page.getByTestId("area");
const menu = () => document.querySelector('[role="menu"]') as HTMLElement;
const item = (name: string | RegExp) => page.getByRole("menuitem", { name });
const more = () => page.getByRole("button", { name: "More" });

afterEach(() => {
	vi.useRealTimers();
});

function fire(target: Element, type: string, init: PointerEventInit & MouseEventInit = {}) {
	const Ctor = type.startsWith("pointer") ? PointerEvent : MouseEvent;
	const e = new Ctor(type, { bubbles: true, cancelable: true, ...init });
	target.dispatchEvent(e);
	return e;
}
const rightClick = (x: number, y: number) => {
	const el = area().element();
	const r = el.getBoundingClientRect();
	const e = fire(el, "contextmenu", { clientX: r.left + x, clientY: r.top + y });
	return { x: r.left + x, y: r.top + y, e };
};

describe("MenuHost", () => {
	it("a contextmenu event opens the data items at the pointer and cancels the native menu", async () => {
		await render(Harness);
		await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
		const p = rightClick(60, 40);
		expect(p.e.defaultPrevented).toBe(true);
		await expect.element(page.getByRole("menu")).toBeVisible();
		await expect.element(item(/^Rename/)).toHaveFocus();
		await settled();
		const r = menu().getBoundingClientRect();
		expect(Math.abs(r.left - p.x)).toBeLessThan(2);
		expect(r.top).toBeGreaterThanOrEqual(p.y - 1);
		expect(r.top).toBeLessThan(p.y + 12);
		expect(await checkA11y(menu())).toHaveNoViolations();
	});

	it("a button click anchors the menu under the button and Escape returns focus to it", async () => {
		await render(Harness);
		await more().click();
		await expect.element(page.getByRole("menu")).toBeVisible();
		await settled();
		const b = more().element().getBoundingClientRect();
		const m = menu().getBoundingClientRect();
		expect(Math.abs(m.left - b.left)).toBeLessThan(2);
		expect(m.top).toBeGreaterThanOrEqual(b.bottom);
		await userEvent.keyboard("{Escape}");
		await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
		await expect.element(more()).toHaveFocus();
	});

	it("the keyboard opens it from the button too, and a second press closes it", async () => {
		await render(Harness);
		more().element().focus();
		await userEvent.keyboard("{Enter}");
		await expect.element(item(/^Rename/)).toHaveFocus();
		await userEvent.keyboard("{Escape}");
		await expect.element(more()).toHaveFocus();
		await more().click();
		await expect.element(page.getByRole("menu")).toBeVisible();
		await more().click();
		await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
	});

	it("a long press opens it under the finger", async () => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		await render(Harness);
		const el = area().element();
		const r = el.getBoundingClientRect();
		const touch = {
			pointerType: "touch",
			pointerId: 7,
			isPrimary: true,
			clientX: r.left + 50,
			clientY: r.top + 30,
		};
		fire(el, "pointerdown", touch);
		await vi.advanceTimersByTimeAsync(499);
		expect(document.querySelector('[role="menu"]')).toBeNull();
		await vi.advanceTimersByTimeAsync(1);
		vi.useRealTimers();
		await expect.element(page.getByRole("menu")).toBeVisible();
		await settled();
		expect(Math.abs(menu().getBoundingClientRect().left - (r.left + 50))).toBeLessThan(2);
	});

	it("a second open moves the menu and swaps its rows", async () => {
		await render(Harness);
		rightClick(40, 30);
		await expect.element(page.getByRole("menu")).toBeVisible();
		await settled();
		await userEvent.keyboard("{Escape}");
		await more().click();
		await expect.element(item(/^Rename/)).toBeVisible();
		await settled();
		expect(menu().getBoundingClientRect().top).toBeGreaterThan(
			area().element().getBoundingClientRect().bottom - 1
		);
	});

	it("renders icon, shortcut hint, separator, destructive, disabled and checkable rows", async () => {
		await render(Harness);
		rightClick(40, 30);
		await expect.element(item(/^Rename/)).toBeVisible();
		const rename = item(/^Rename/).element();
		expect(rename.querySelector(".ca-dropdown-item__icon svg")).not.toBeNull();
		const kbd = rename.querySelector("kbd");
		expect(kbd).not.toBeNull();
		expect(kbd?.textContent).toMatch(/Rename|Shift/);
		expect(menu().querySelector('[role="separator"]')).not.toBeNull();
		expect(
			item(/^Delete/)
				.element()
				.classList.contains("ca-dropdown-item--destructive")
		).toBe(true);
		expect(item("Locked").element().getAttribute("aria-disabled")).toBe("true");
		await expect
			.element(page.getByRole("menuitemcheckbox", { name: "Pinned" }))
			.toHaveAttribute("aria-checked", "false");
		await expect.element(item("Move to")).toHaveAttribute("aria-haspopup", "menu");
		expect(await checkA11y(menu())).toHaveNoViolations();
	});

	it("choosing a row runs its onselect once and closes; a checkable row keeps the menu open", async () => {
		const log: string[] = [];
		await render(Harness, { log });
		rightClick(40, 30);
		await page.getByRole("menuitemcheckbox", { name: "Pinned" }).click();
		expect(log).toEqual(["pinned true"]);
		await expect.element(page.getByTestId("pinned")).toHaveTextContent("true");
		await expect.element(page.getByRole("menu")).toBeVisible();
		await item(/^Rename/).click();
		expect(log).toEqual(["pinned true", "rename area"]);
		await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
	});

	it("a submenu opens with ArrowRight and its row runs onselect", async () => {
		const log: string[] = [];
		await render(Harness, { log });
		rightClick(40, 30);
		await expect.element(item(/^Rename/)).toHaveFocus();
		await userEvent.keyboard("{ArrowDown}{ArrowDown}{ArrowRight}");
		await expect.element(item("Archive")).toHaveFocus();
		await userEvent.keyboard("{Enter}");
		expect(log).toEqual(["archive area"]);
		await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
	});

	it("arrows, typeahead and Escape follow the menu primitives", async () => {
		await render(Harness);
		rightClick(40, 30);
		await expect.element(item(/^Rename/)).toHaveFocus();
		await userEvent.keyboard("{ArrowDown}");
		await expect.element(page.getByRole("menuitemcheckbox", { name: "Pinned" })).toHaveFocus();
		await userEvent.keyboard("d");
		await expect.element(item(/^Delete/)).toHaveFocus();
		await userEvent.keyboard("{Escape}");
		await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
	});

	it("an outside press closes it", async () => {
		await render(Harness);
		rightClick(40, 30);
		await expect.element(page.getByRole("menu")).toBeVisible();
		await page.getByRole("button", { name: "After" }).click({ force: true });
		await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
	});

	it("page scroll, window resize and window blur close it; scrolling inside the menu does not", async () => {
		await render(Harness);
		for (const type of ["scroll", "resize", "blur"]) {
			rightClick(40, 30);
			await expect.element(page.getByRole("menu")).toBeVisible();
			await settled();
			if (type === "scroll") menu().dispatchEvent(new Event("scroll", { bubbles: false }));
			expect(menu()).not.toBeNull();
			if (type === "scroll") document.dispatchEvent(new Event("scroll"));
			else window.dispatchEvent(new Event(type));
			await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
		}
	});

	it("the shortcut hint names the keys in words for a screen reader and sets no accessible name loss", async () => {
		await render(Harness);
		rightClick(40, 30);
		await expect.element(item(/Delete/)).toBeVisible();
		const kbd = item(/^Delete/)
			.element()
			.querySelector("kbd") as HTMLElement;
		expect(kbd.querySelector('[aria-hidden="true"]')).not.toBeNull();
		expect(kbd.querySelector(".ca-sr-only")?.textContent).toBe("Delete");
		const rename = item(/^Rename/)
			.element()
			.querySelector("kbd") as HTMLElement;
		expect(rename.querySelector(".ca-sr-only")?.textContent).toMatch(
			/^(Shift Command|Control Shift) R$/
		);
		expect(rename.querySelector('[aria-hidden="true"]')?.textContent).toMatch(
			/^(⇧⌘R|Ctrl\+Shift\+R)$/
		);
	});
});
