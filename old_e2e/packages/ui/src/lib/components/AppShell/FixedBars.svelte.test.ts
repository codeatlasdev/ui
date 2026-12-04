import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { VIEWPORTS } from "../../../../tests/viewports";
import { toast } from "../../stores/toast.svelte.js";
import Harness from "./FixedBars.test.svelte";

// #1591, rule `fixed-bar-cover`: a fixed or sticky bar registers its block size per edge, and what
// floats over the page (a toast) or rests at its edge (StickyActions) clears the bars already there.
const html = document.documentElement;
const rect = (el: Element) => el.getBoundingClientRect();
const overlap = (a: Element, b: Element) => {
	const [x, y] = [rect(a), rect(b)];
	const w = Math.min(x.right, y.right) - Math.max(x.left, y.left);
	const h = Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top);
	return w > 0.5 && h > 0.5 ? w * h : 0;
};
const inset = (name: string) => Number.parseFloat(html.style.getPropertyValue(name));
const settle = () =>
	new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));

beforeEach(async () => {
	await page.viewport(...VIEWPORTS.mobile);
	html.style.removeProperty("--ca-toaster-bottom");
});
afterEach(() => {
	html.classList.remove("dark");
	for (const t of [...toast.items]) toast.remove(t.id);
});

function bars(root: HTMLElement) {
	return {
		nav: root.querySelector(".ca-bottom-nav") as HTMLElement | null,
		actions: root.querySelector(".ca-sticky-actions") as HTMLElement,
		stack: document.querySelector(".ca-toaster") as HTMLElement,
	};
}

describe("fixed bars never cover each other (#1591)", () => {
	for (const scheme of ["light", "dark"] as const) {
		it(`BottomNav, StickyActions and a toast do not overlap (${scheme})`, async () => {
			html.classList.toggle("dark", scheme === "dark");
			const screen = await render(Harness, {});
			toast.success("Saved", 0);
			await expect.element(screen.getByRole("status")).toBeVisible();
			await settle();
			const { nav, actions, stack } = bars(screen.container);
			const toastEl = stack.querySelector("[role=status]") as HTMLElement;
			expect(overlap(nav as Element, actions)).toBe(0);
			expect(overlap(nav as Element, toastEl)).toBe(0);
			expect(overlap(actions, toastEl)).toBe(0);
			// Every control the bars hold, not only their boxes.
			for (const control of [
				...(nav as Element).querySelectorAll("button, a"),
				...actions.querySelectorAll("button"),
			]) {
				expect(overlap(control, toastEl)).toBe(0);
			}
			for (const control of actions.querySelectorAll("button"))
				expect(overlap(control, nav as Element)).toBe(0);
			window.scrollTo(0, document.documentElement.scrollHeight);
			await settle();
			expect(overlap(nav as Element, actions)).toBe(0);
			expect(overlap(actions, toastEl)).toBe(0);
		});
	}

	it("follows the BottomNav when it hides and shows", async () => {
		const screen = await render(Harness, {});
		toast.success("Saved", 0);
		await expect.element(screen.getByRole("status")).toBeVisible();
		const withNav = bars(screen.container);
		const live = () => document.querySelector(".ca-toaster [role=status]") as HTMLElement;
		const navH = rect(withNav.nav as Element).height;
		await settle();
		const restWith = window.innerHeight - rect(withNav.actions).bottom;
		expect(restWith).toBeGreaterThanOrEqual(navH - 1);

		await screen.rerender({ nav: false });
		await settle();
		const without = bars(screen.container);
		// Nothing below the sticky bar: it rests on the screen edge and the toast sits right above it.
		expect(window.innerHeight - rect(without.actions).bottom).toBeLessThanOrEqual(1);
		expect(overlap(without.actions, live())).toBe(0);
		// StickyActions still holds the edge, but covers nothing the page must pad for.
		expect(html.style.getPropertyValue("--ca-inset-bottom")).toBe("0px");

		await screen.rerender({ nav: true });
		await settle();
		const back = bars(screen.container);
		expect(overlap(back.nav as Element, back.actions)).toBe(0);
		expect(overlap(back.nav as Element, live())).toBe(0);
		expect(overlap(back.actions, live())).toBe(0);
	});

	it("a bar that changes height updates the inset", async () => {
		const screen = await render(Harness, { nav: false, topBar: 48 });
		await expect.poll(() => inset("--ca-inset-top")).toBe(48);
		await screen.rerender({ nav: false, topBar: 96 });
		await expect.poll(() => inset("--ca-inset-top")).toBe(96);
		await screen.rerender({ nav: false, topBar: 0 });
		await expect.poll(() => html.style.getPropertyValue("--ca-inset-top")).toBe("");
	});

	it("a top toast clears a fixed top bar", async () => {
		const screen = await render(Harness, { nav: false, topBar: 96 });
		toast.success("Saved", { position: "top-right", duration: 0 });
		await expect.element(screen.getByRole("status")).toBeVisible();
		await settle();
		const bar = screen.container.querySelector("[data-testid=top-bar]") as HTMLElement;
		const toastEl = document.querySelector(".ca-toaster [role=status]") as HTMLElement;
		expect(overlap(bar, toastEl)).toBe(0);
	});
});
