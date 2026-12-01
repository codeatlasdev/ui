import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { touchTarget } from "../../../../tests/touch-target";
import { VIEWPORTS } from "../../../../tests/viewports";
import Harness from "./DisplayOptionsHarness.test.svelte";
import type { DisplayStorage } from "./display-options.svelte";

const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));
const waitFor = (fn: () => boolean) => expect.poll(fn, { timeout: 30_000 }).toBe(true);
const trigger = () => document.querySelector(".ca-display-options__trigger") as HTMLButtonElement;
const dialog = () => document.querySelector("[role=dialog]") as HTMLElement | null;
const out = (id: string) => document.querySelector(`[data-testid=${id}]`)?.textContent;
const memory = (): DisplayStorage & { data: Map<string, string> } => {
	const data = new Map<string, string>();
	return {
		data,
		get: (k) => data.get(k) ?? null,
		set: (k, v) => void data.set(k, v),
		remove: (k) => void data.delete(k),
	};
};
const press = (k: string, init: KeyboardEventInit = {}, target: EventTarget = document.body) => {
	target.dispatchEvent(
		new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...init })
	);
	return frame();
};

describe("DisplayOptions popover (#1041)", () => {
	it("opens a 300px popover with the four sections and no inner scroll at 14 chips", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness);
		await screen.getByRole("button", { name: "Display options" }).click();
		await expect.poll(() => dialog()?.getBoundingClientRect().width).toBe(300);
		const d = dialog() as HTMLElement;
		expect(d.querySelector(".ca-display-options__layout")).not.toBeNull();
		expect(d.querySelectorAll("[role=group] .ca-display-options__chip")).toHaveLength(14);
		expect(d.querySelectorAll(".ca-sel").length).toBeGreaterThanOrEqual(2);
		expect(d.querySelector("[role=switch]")).not.toBeNull();
		expect(d.scrollHeight).toBeLessThanOrEqual(d.clientHeight);
		expect(trigger().getAttribute("aria-haspopup")).toBe("dialog");
		expect(trigger().getAttribute("aria-expanded")).toBe("true");
		expect(await checkA11y(document.body)).toHaveNoViolations();
	});

	it("chips are aria-pressed buttons and toggle the value", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const changes: string[] = [];
		const screen = await render(Harness, { changes });
		await screen.getByRole("button", { name: "Display options" }).click();
		const chip = screen.getByRole("button", { name: "Prop 9" });
		await expect.element(chip).toHaveAttribute("aria-pressed", "false");
		await chip.click();
		await expect.element(chip).toHaveAttribute("aria-pressed", "true");
		expect(changes).toEqual(["props"]);
	});

	it("the layout control switches the layout", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness);
		await screen.getByRole("button", { name: "Display options" }).click();
		await screen.getByRole("radio", { name: "List" }).click();
		await expect.poll(() => out("layout")).toBe("list");
	});

	it("Escape closes the popover and returns focus to the button", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness);
		await screen.getByRole("button", { name: "Display options" }).click();
		expect(dialog()).not.toBeNull();
		await userEvent.keyboard("{Escape}");
		await waitFor(() => dialog() === null);
		expect(document.activeElement).toBe(trigger());
	});

	it("chip off-state text has at least 4.5:1 against its fill, light and dark", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness);
		await screen.getByRole("button", { name: "Display options" }).click();
		for (const dark of [false, true]) {
			document.documentElement.classList.toggle("dark", dark);
			try {
				expect(
					await checkA11y(dialog() as HTMLElement, { runOnly: ["color-contrast"] })
				).toHaveNoViolations();
			} finally {
				document.documentElement.classList.remove("dark");
			}
		}
	});
});

describe("DisplayOptions modified, reset and persistence (#1041)", () => {
	it("the dot and the text show only while the view differs; Reset goes back", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const resets: number[] = [];
		const storage = memory();
		const screen = await render(Harness, { storage, resets });
		expect(document.querySelector(".ca-display-options__dot")).toBeNull();
		expect(out("modified")).toBe("no");
		await screen.getByRole("button", { name: "Display options" }).click();
		expect(screen.getByRole("button", { name: "Reset to default" }).elements()).toHaveLength(0);
		await screen.getByRole("button", { name: "Prop 9" }).click();
		expect(out("modified")).toBe("yes");
		await expect.poll(() => storage.data.has("deals:u1")).toBe(true);
		expect(document.querySelector(".ca-display-options__dot")).not.toBeNull();
		expect(trigger().textContent).toContain("Options changed");
		await screen.getByRole("button", { name: "Reset to default" }).click();
		expect(resets).toHaveLength(1);
		// Reset forgets the stored value, not only the screen.
		expect(storage.data.has("deals:u1")).toBe(false);
		await expect
			.element(screen.getByRole("button", { name: "Prop 9" }))
			.toHaveAttribute("aria-pressed", "false");
		expect(out("modified")).toBe("no");
		expect(document.querySelector(".ca-display-options__dot")).toBeNull();
	});

	it("flipping a chip back to its default turns modified off again", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { storage: memory() });
		await screen.getByRole("button", { name: "Display options" }).click();
		await screen.getByRole("button", { name: "Prop 9" }).click();
		expect(out("modified")).toBe("yes");
		await screen.getByRole("button", { name: "Prop 9" }).click();
		expect(out("modified")).toBe("no");
	});

	it("the value survives a reload, per user, and Reset forgets it", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const storage = memory();
		const first = await render(Harness, { storage, userId: "ana" });
		await first.getByRole("button", { name: "Display options" }).click();
		await first.getByRole("radio", { name: "List" }).click();
		await expect.poll(() => storage.data.has("deals:ana")).toBe(true);
		first.unmount();
		const second = await render(Harness, { storage, userId: "ana" });
		await expect.poll(() => out("layout")).toBe("list");
		expect(out("modified")).toBe("yes");
		second.unmount();
		await render(Harness, { storage, userId: "bruno" });
		await frame();
		expect(out("layout")).toBe("board");
	});

	it("a corrupted or older stored value falls back field by field", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const storage = memory();
		storage.data.set("deals:u1", "{not json");
		const a = await render(Harness, { storage });
		await frame();
		expect(out("layout")).toBe("board");
		a.unmount();
		storage.data.set("deals:u1", JSON.stringify({ v: 0, value: { layout: "list" } }));
		const b = await render(Harness, { storage });
		await frame();
		expect(out("layout")).toBe("board");
		b.unmount();
		storage.data.set(
			"deals:u1",
			JSON.stringify({
				v: 1,
				value: { layout: 7, group: "owner", props: { p0: false, p1: "x", ghost: true } },
			})
		);
		await render(Harness, { storage });
		await expect.poll(() => out("modified")).toBe("yes");
		const screen = page;
		await screen.getByRole("button", { name: "Display options" }).click();
		// layout (wrong type) is the default; group is the stored one; p0 off, p1 keeps its default (on)
		await expect.element(page.getByRole("radio", { name: "Board" })).toBeChecked();
		await expect
			.element(page.getByRole("button", { name: "Prop 0" }))
			.toHaveAttribute("aria-pressed", "false");
		await expect
			.element(page.getByRole("button", { name: "Prop 1" }))
			.toHaveAttribute("aria-pressed", "true");
	});

	it("a version bump drops the older value", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const storage = memory();
		storage.data.set("deals:u1", JSON.stringify({ v: 1, value: { layout: "list" } }));
		await render(Harness, { storage, version: 2 });
		await frame();
		expect(out("layout")).toBe("board");
	});

	it("Save as default calls back with the value, only while modified", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const saved: unknown[] = [];
		const screen = await render(Harness, { storage: memory(), withSave: true, saved });
		await screen.getByRole("button", { name: "Display options" }).click();
		expect(screen.getByRole("button", { name: "Save as default" }).elements()).toHaveLength(0);
		await screen.getByRole("radio", { name: "List" }).click();
		await screen.getByRole("button", { name: "Save as default" }).click();
		expect((saved[0] as { layout: string }).layout).toBe("list");
	});
});

describe("DisplayOptions shortcuts and phone sheet (#1041)", () => {
	it("Shift+V opens and Mod+B switches the layout, outside a text field only", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		await render(Harness, { storage: memory(), shortcuts: true });
		const field = document.querySelector("[data-testid=field]") as HTMLElement;
		await press("V", { shiftKey: true }, field);
		await frame();
		expect(trigger().getAttribute("aria-expanded")).toBe("false");
		expect(dialog()).toBeNull();
		await press("B", { ctrlKey: true, metaKey: true }, field);
		expect(out("layout")).toBe("board");
		await press("V", { shiftKey: true });
		await expect.poll(() => dialog()).not.toBeNull();
		expect(trigger().getAttribute("aria-keyshortcuts")).toBe("Shift+V");
		await press("Escape");
		const mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
		await press("b", mac ? { metaKey: true } : { ctrlKey: true });
		await expect.poll(() => out("layout")).toBe("list");
		await press("b", mac ? { metaKey: true } : { ctrlKey: true });
		await expect.poll(() => out("layout")).toBe("board");
	});

	it("on a phone it is a bottom sheet, every control 44px and no chip cut", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const screen = await render(Harness, { storage: memory() });
		await screen.getByRole("button", { name: "Display options" }).click();
		const d = dialog() as HTMLElement;
		await expect.poll(() => d.getBoundingClientRect().width).toBeGreaterThan(300);
		const need = touchTarget();
		for (const el of d.querySelectorAll<HTMLElement>(
			".ca-display-options__chip, .ca-display-options__flip"
		)) {
			expect(el.getBoundingClientRect().height).toBeGreaterThanOrEqual(need);
			const r = el.getBoundingClientRect();
			expect(r.right).toBeLessThanOrEqual(window.innerWidth);
			expect(r.left).toBeGreaterThanOrEqual(0);
		}
		expect(trigger().getBoundingClientRect().width).toBeGreaterThanOrEqual(need);
		expect(await checkA11y(document.body)).toHaveNoViolations();
	});
});
