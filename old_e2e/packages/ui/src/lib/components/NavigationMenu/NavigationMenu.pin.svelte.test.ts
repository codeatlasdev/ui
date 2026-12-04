import { describe, expect, it } from "vitest";
import { cdp, page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import Harness from "./NavigationMenu.test.svelte";

// #1078: a menu opened by hover and then clicked out of habit must stay open, whenever the click
// comes (a 600 ms grace closed it at 601 ms); a diagonal path toward a wide panel must not close it
// or hand it to the neighbour button it crosses.
const trigger = (name: string) => page.getByRole("button", { name, exact: true });
const expanded = (name: string) => trigger(name).element().getAttribute("aria-expanded");
const rect = (el: Element) => el.getBoundingClientRect();
const move = (x: number, y: number) =>
	cdp().send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
const wait = (ms: number) =>
	// real-time: the menu's own timers are what is measured; a fake clock would not see the CDP pointer.
	new Promise((r) => setTimeout(r, ms));

describe("NavigationMenu pin (#1078)", () => {
	for (const delay of [50, 150, 400, 600, 1500])
		it(`hover, click after ${delay} ms pins; next click closes`, async () => {
			await render(Harness, { closeDelay: 150 });
			await trigger("Products").hover();
			await expect.poll(() => expanded("Products")).toBe("true");
			await wait(delay);
			await trigger("Products").click();
			expect(expanded("Products")).toBe("true");
			await trigger("Products").click();
			await expect.poll(() => expanded("Products")).toBe("false");
		});

	it("a click pins it: leaving keeps it, Escape closes and unpins", async () => {
		await page.viewport(1280, 720);
		await render(Harness, { closeDelay: 100 });
		await trigger("Products").click();
		// Far from the menu and its panel (a hover on "After" would land on the open panel).
		await move(900, 600);
		await wait(300);
		expect(expanded("Products")).toBe("true");
		(trigger("Products").element() as HTMLElement).focus();
		await userEvent.keyboard("{Escape}");
		await expect.poll(() => expanded("Products")).toBe("false");
		// The next hover open is provisional again: leaving closes it.
		await trigger("Products").hover();
		await expect.poll(() => expanded("Products")).toBe("true");
		await move(900, 600);
		await expect.poll(() => expanded("Products")).toBe("false");
	});

	it("diagonal to a wide panel stays open over the neighbour", async () => {
		await page.viewport(1280, 720);
		await render(Harness, { closeDelay: 150, wide: true });
		const t = rect(trigger("Products").element());
		await move(t.left + t.width / 2, t.top + t.height / 2);
		await expect.poll(() => expanded("Products")).toBe("true");
		const panel = rect(document.querySelector(".ca-navmenu-panel") as HTMLElement);
		const resources = rect(trigger("Resources").element());
		expect(panel.right).toBeGreaterThan(resources.right);
		// From the trigger's centre to just inside the panel's far top corner: a shallow line that
		// crosses the Resources button. 12 steps, 50 ms apart: 600 ms, four times the close delay.
		const from = { x: t.left + t.width / 2, y: t.top + t.height / 2 };
		const to = { x: panel.right - 8, y: panel.top + 8 };
		let crossed = false;
		for (let i = 1; i <= 12; i++) {
			const x = from.x + ((to.x - from.x) * i) / 12;
			const y = from.y + ((to.y - from.y) * i) / 12;
			if (
				x >= resources.left &&
				x <= resources.right &&
				y >= resources.top &&
				y <= resources.bottom
			)
				crossed = true;
			await move(x, y);
			await wait(50);
			expect(expanded("Products"), `step ${i}`).toBe("true");
			expect(expanded("Resources"), `step ${i}`).toBe("false");
		}
		expect(crossed).toBe(true);
	});

	it("a pointer that stops on the way to the panel keeps it; leaving the path closes it", async () => {
		await page.viewport(1280, 720);
		await render(Harness, { closeDelay: 150, wide: true });
		const t = rect(trigger("Products").element());
		await move(t.left + t.width / 2, t.top + t.height / 2);
		await expect.poll(() => expanded("Products")).toBe("true");
		const panel = rect(document.querySelector(".ca-navmenu-panel") as HTMLElement);
		// Halfway down toward the panel, under the trigger, then the hand rests: 7 close delays.
		await move(t.left + t.width / 2, (t.bottom + panel.top) / 2);
		await wait(1050);
		expect(expanded("Products")).toBe("true");
		// Off the path, far from both: the usual close delay closes it.
		await move(t.left + t.width / 2, panel.bottom + 200);
		await expect.poll(() => expanded("Products"), { timeout: 2000 }).toBe("false");
	});

	it("focusOnOpen=first: Enter focuses the first link", async () => {
		await render(Harness, { focusOnOpen: "first" });
		(trigger("Products").element() as HTMLElement).focus();
		await userEvent.keyboard("{Enter}");
		await expect.poll(() => document.activeElement?.textContent).toContain("Analytics");
	});
});
