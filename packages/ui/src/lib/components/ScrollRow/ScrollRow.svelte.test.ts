import { describe, expect, it } from "vitest";
import { cdp, page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { q } from "../../../../tests/dom";
import { touchTarget } from "../../../../tests/touch-target";
import Harness from "./ScrollRow.test.svelte";

// #1088: a strip of pills in a hand-made scroller drew the second group on top of the last pill of the
// first. ScrollRow owns the layout contract, so sibling items cannot overlap, in any width or scheme.
const WIDTHS = [360, 390, 768] as const;
const boxes = (root: ParentNode, sel: string) =>
	[...root.querySelectorAll(sel)].map((e) => e.getBoundingClientRect());

/** Sibling items that overlap, or an item outside its group's box: a list of what is wrong. */
function overlaps(root: HTMLElement, itemSel: string, groupSel: string): string[] {
	const bad: string[] = [];
	const items = [...root.querySelectorAll<HTMLElement>(itemSel)];
	for (let i = 0; i < items.length; i++) {
		const a = items[i].getBoundingClientRect();
		for (let j = i + 1; j < items.length; j++) {
			const b = items[j].getBoundingClientRect();
			if (a.left < b.right - 0.5 && b.left < a.right - 0.5)
				bad.push(`${items[i].textContent?.trim()} over ${items[j].textContent?.trim()}`);
		}
	}
	for (const g of root.querySelectorAll<HTMLElement>(groupSel)) {
		const box = g.getBoundingClientRect();
		for (const it of g.querySelectorAll<HTMLElement>(itemSel)) {
			const r = it.getBoundingClientRect();
			if (r.left < box.left - 0.5 || r.right > box.right + 0.5)
				bad.push(`${it.textContent?.trim()} outside its group`);
		}
	}
	return bad;
}

async function withScheme<T>(dark: boolean, fn: () => Promise<T>) {
	document.documentElement.classList.toggle("dark", dark);
	try {
		return await fn();
	} finally {
		document.documentElement.classList.remove("dark");
	}
}

async function coarse<T>(fn: () => Promise<T>) {
	await page.viewport(390, 844);
	await cdp().send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
	try {
		return await fn();
	} finally {
		await cdp().send("Emulation.setTouchEmulationEnabled", { enabled: false });
	}
}

const hits = (el: Element, dy: number) => {
	const r = el.getBoundingClientRect();
	const hit = document.elementFromPoint(r.left + r.width / 2, r.top + dy);
	return !!hit && (hit === el || el.contains(hit));
};

describe("ScrollRow (#1088)", () => {
	it("a hand-made strip lets the second group overlap the first (the bug)", async () => {
		await page.viewport(390, 844);
		const screen = await render(Harness, { raw: true });
		expect(overlaps(screen.container, ".ca-chip", ".raw-group").length).toBeGreaterThan(0);
	});

	it("no item overlaps another or leaves its group, at rest, scrolled and after a change", async () => {
		for (const dark of [false, true]) {
			await withScheme(dark, async () => {
				for (const w of WIDTHS) {
					await page.viewport(w, 844);
					const screen = await render(Harness);
					const root = screen.container as HTMLElement;
					const strip = q(root, ".ca-scroll-row");
					const where = `${w}px ${dark ? "dark" : "light"}`;
					expect(strip.scrollWidth, where).toBeGreaterThan(strip.clientWidth);
					expect(overlaps(root, ".ca-chip", ".ca-scroll-row-group"), `${where} at rest`).toEqual(
						[]
					);
					strip.scrollLeft = strip.scrollWidth;
					expect(overlaps(root, ".ca-chip", ".ca-scroll-row-group"), `${where} scrolled`).toEqual(
						[]
					);
					const last = [...root.querySelectorAll<HTMLElement>(".ca-chip")].at(-1) as HTMLElement;
					last.click();
					await expect.poll(() => last.getAttribute("aria-pressed")).toBe("true");
					expect(overlaps(root, ".ca-chip", ".ca-scroll-row-group"), `${where} after`).toEqual([]);
					// The groups sit one after the other, the divider between them.
					const [g1, g2] = boxes(root, ".ca-scroll-row-group");
					expect(g1.right, where).toBeLessThanOrEqual(g2.left);
					screen.unmount();
				}
			});
		}
	});

	it("the divider is a vertical separator between the groups, as tall as the items", async () => {
		await page.viewport(390, 844);
		const screen = await render(Harness);
		const root = screen.container as HTMLElement;
		const sep = q(root, ".ca-scroll-row [role='separator']");
		expect(sep.getAttribute("aria-orientation")).toBe("vertical");
		const [g1, g2] = boxes(root, ".ca-scroll-row-group");
		const d = sep.getBoundingClientRect();
		expect(d.left).toBeGreaterThanOrEqual(g1.right);
		expect(d.right).toBeLessThanOrEqual(g2.left);
		expect(d.width).toBeGreaterThan(0);
		expect(d.height).toBe(q(root, ".ca-chip").getBoundingClientRect().height);
		// It never shrinks, however narrow the strip.
		expect(getComputedStyle(sep).flexShrink).toBe("0");
	});

	it("scrolls the item that becomes active into view, clear of the fade gutter", async () => {
		await page.viewport(390, 844);
		const screen = await render(Harness);
		const strip = q(screen.container, ".ca-scroll-row");
		expect(strip.scrollLeft).toBe(0);
		const chips = [...strip.querySelectorAll<HTMLElement>(".ca-chip")];
		const target = chips[chips.length - 2];
		target.click();
		await expect.poll(() => target.getAttribute("aria-pressed")).toBe("true");
		const gutter = Number.parseFloat(getComputedStyle(strip).scrollPaddingInline);
		expect(gutter).toBeGreaterThan(0);
		await expect
			.poll(() => {
				const box = strip.getBoundingClientRect();
				const r = target.getBoundingClientRect();
				return r.left >= box.left + gutter - 1 && r.right <= box.right - gutter + 1;
			})
			.toBe(true);
		expect(strip.scrollLeft).toBeGreaterThan(0);
	});

	it("reveals the active item on mount and an item that gets aria-current", async () => {
		await page.viewport(390, 844);
		const screen = await render(Harness, { active: "Logística" });
		const strip = q(screen.container, ".ca-scroll-row");
		expect(strip.scrollLeft).toBeGreaterThan(0);
		const chip = q(strip, ".ca-chip[aria-pressed='true']");
		const box = strip.getBoundingClientRect();
		expect(chip.getBoundingClientRect().right).toBeLessThanOrEqual(box.right);
		strip.scrollLeft = 0;
		const first = q(strip, ".ca-chip");
		first.setAttribute("aria-current", "page");
		await expect.poll(() => first.getBoundingClientRect().left >= box.left).toBe(true);
	});

	it("fades only the edge that hides more items, and not at all when everything fits", async () => {
		await page.viewport(390, 844);
		const screen = await render(Harness);
		const strip = q(screen.container, ".ca-scroll-row");
		await expect.poll(() => strip.dataset.fade).toBe("end");
		expect(getComputedStyle(strip).maskImage).not.toBe("none");
		strip.scrollLeft = strip.clientWidth / 2;
		await expect.poll(() => strip.dataset.fade).toBe("both");
		strip.scrollLeft = strip.scrollWidth;
		await expect.poll(() => strip.dataset.fade).toBe("start");
		const fits = await render(Harness, { few: true });
		const small = q(fits.container, ".ca-scroll-row");
		expect(small.dataset.fade).toBeUndefined();
		expect(getComputedStyle(small).maskImage).toBe("none");
		const off = await render(Harness, { fade: false });
		const plain = q(off.container, ".ca-scroll-row");
		expect(plain.dataset.fade).toBeUndefined();
		expect(getComputedStyle(plain).maskImage).toBe("none");
	});

	it("scrolls sideways with no scrollbar and contained overscroll, no snapping", async () => {
		await page.viewport(390, 844);
		const screen = await render(Harness);
		const strip = q(screen.container, ".ca-scroll-row");
		const s = getComputedStyle(strip);
		expect(s.overflowX).toBe("auto");
		expect(s.overscrollBehaviorX).toBe("contain");
		expect(s.scrollbarWidth).toBe("none");
		expect(s.scrollSnapType).toBe("none");
		expect(strip.getAttribute("role")).toBe("group");
		expect(strip.getAttribute("aria-label")).toBe("Visões");
	});

	it("keeps the focus ring of the first item inside the scroller", async () => {
		await page.viewport(390, 844);
		const screen = await render(Harness);
		const strip = q(screen.container, ".ca-scroll-row");
		const chip = q(strip, ".ca-chip");
		const box = strip.getBoundingClientRect();
		const r = chip.getBoundingClientRect();
		// 2px ring + 2px offset must fit between the chip and the edge the scroller clips at.
		expect(r.top - box.top).toBeGreaterThanOrEqual(4);
		expect(r.left - box.left).toBeGreaterThanOrEqual(4);
	});

	it("gives any interactive child the whole 44px hit area on touch, without growing the row", async () => {
		await coarse(async () => {
			const screen = await render(Harness);
			const strip = q(screen.container, ".ca-scroll-row");
			expect(matchMedia("(pointer: coarse)").matches).toBe(true);
			for (const el of [q(strip, ".ca-chip"), q(strip, "button.plain")]) {
				// Hit-testing only sees what is on screen: scroll the item there first.
				strip.scrollLeft = el.matches(".plain") ? strip.scrollWidth : 0;
				const h = el.getBoundingClientRect().height;
				const gap = (touchTarget() - h) / 2;
				expect(gap).toBeGreaterThan(4);
				expect(hits(el, -(gap - 1))).toBe(true);
				expect(hits(el, h + gap - 1)).toBe(true);
			}
			const chip = q(strip, ".ca-chip");
			const sr = strip.getBoundingClientRect();
			const h = chip.getBoundingClientRect().height;
			const gap = (touchTarget() - h) / 2;
			// The bleed is cancelled by a negative margin: in the page the row is as tall as its items.
			expect(sr.height - 2 * gap).toBeCloseTo(h, 0);
			expect(strip.parentElement?.getBoundingClientRect().height).toBeLessThan(h + 2 * 12 + 2);
		});
	});

	it("passes axe with a group name, a divider and a faded edge", async () => {
		await page.viewport(390, 844);
		for (const props of [{}, { fade: false }, { few: true }]) {
			const screen = await render(Harness, props);
			expect(await checkA11y(screen.container)).toHaveNoViolations();
			screen.unmount();
		}
	});
});
