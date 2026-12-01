import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { touchTarget } from "../../../../tests/touch-target";
import { VIEWPORTS } from "../../../../tests/viewports";
import Harness from "./KanbanQuiet.test.svelte";

const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));
const col = (id: string) => document.querySelector(`[data-kanban-column="${id}"]`) as HTMLElement;
const li = (id: string) => document.querySelector(`[data-card-id="${id}"]`) as HTMLElement;
/** A type token resolved by the browser: the design says 12/13px at the root size the kit sets. */
const token = (name: string) => {
	const probe = document.createElement("div");
	probe.style.cssText = `position:absolute;visibility:hidden;font-size:var(${name})`;
	document.body.append(probe);
	const px = getComputedStyle(probe).fontSize;
	probe.remove();
	return px;
};
const scheme = async (name: "light" | "dark", fn: () => Promise<void>) => {
	document.documentElement.classList.toggle("dark", name === "dark");
	try {
		await fn();
	} finally {
		document.documentElement.classList.remove("dark");
	}
};

describe("Kanban quiet variant (#1042)", () => {
	it("columns have no box, cards no border, at most two surface levels", async () => {
		await page.viewport(1440, 900);
		await render(Harness);
		const c = getComputedStyle(col("new"));
		expect(c.borderTopWidth).toBe("0px");
		expect(c.backgroundColor).toBe("rgba(0, 0, 0, 0)");
		const card = getComputedStyle(li("n0"));
		expect(card.borderTopWidth).toBe("0px");
		// A 0.5px ring in place of the border.
		expect(card.boxShadow).toMatch(/0px 0px 0px 0\.5px$/);
		expect(card.borderRadius).not.toBe("0px");
		// Column transparent, card the one fill: two levels with the page.
		expect(card.backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
	});

	it("the header has a status dot, no rail; type is 12/13 and never above 500", async () => {
		await page.viewport(1440, 900);
		await render(Harness);
		const head = col("new").querySelector(".ca-kanban__head") as HTMLElement;
		expect(head.querySelector(".ca-kanban__rail")).toBeNull();
		const dot = head.querySelector(".ca-kanban__dot") as HTMLElement;
		const d = dot.getBoundingClientRect();
		expect(d.width).toBeGreaterThanOrEqual(8);
		expect(d.width).toBeLessThanOrEqual(10);
		expect(getComputedStyle(dot).backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
		for (const el of [
			head.querySelector(".ca-kanban__title"),
			head.querySelector(".ca-kanban__count"),
			col("new").querySelector(".ca-kanban__body"),
			col("new").querySelector(".ca-card-meta"),
			col("new").querySelector(".ca-card-chip"),
		] as HTMLElement[]) {
			const cs = getComputedStyle(el);
			expect(Number(cs.fontWeight)).toBeLessThanOrEqual(500);
			expect([token("--ca-font-size-caption"), token("--ca-font-size-label")]).toContain(
				cs.fontSize
			);
		}
		expect(getComputedStyle(head.querySelector(".ca-kanban__title") as HTMLElement).fontSize).toBe(
			token("--ca-font-size-label")
		);
		expect(getComputedStyle(head.querySelector(".ca-kanban__count") as HTMLElement).fontSize).toBe(
			token("--ca-font-size-label")
		);
	});

	it("hover only lightens the card, within 150ms, and the cursor is the default", async () => {
		await page.viewport(1440, 900);
		await render(Harness);
		const card = li("n0");
		expect(getComputedStyle(card).transitionDuration).toBe("0.15s");
		expect(getComputedStyle(card.querySelector(".ca-kanban__body") as HTMLElement).cursor).toBe(
			"default"
		);
		const rest = getComputedStyle(card).backgroundColor;
		const before = card.getBoundingClientRect().height;
		await page.elementLocator(card).hover();
		await expect
			.poll(() => getComputedStyle(card).backgroundColor, { timeout: 5000 })
			.not.toBe(rest);
		expect(card.getBoundingClientRect().height).toBe(before);
	});

	it("the chip is 24px with no fill, its dot 9px; meta is a 12px-token row", async () => {
		await page.viewport(1440, 900);
		await render(Harness);
		const chip = col("new").querySelector(".ca-card-chip") as HTMLElement;
		expect(chip.getBoundingClientRect().height).toBe(24);
		expect(getComputedStyle(chip).backgroundColor).toBe("rgba(0, 0, 0, 0)");
		const dot = chip.querySelector(".ca-card-chip__dot") as HTMLElement;
		expect(dot.getBoundingClientRect().width).toBe(9);
		const icon = col("new").querySelector(".ca-card-chip__icon") as HTMLElement;
		expect(icon.getBoundingClientRect().width).toBe(14);
		expect(
			getComputedStyle(col("new").querySelector(".ca-card-meta") as HTMLElement).fontSize
		).toBe(token("--ca-font-size-caption"));
	});

	it("secondary text and states pass contrast in light and dark, 1440 and 390", async () => {
		for (const [w, h] of [[1440, 900], VIEWPORTS.mobile] as const) {
			await page.viewport(w, h);
			const screen = await render(Harness, { height: h - 40 });
			for (const name of ["light", "dark"] as const)
				await scheme(name, async () => {
					expect(await checkA11y(screen.container)).toHaveNoViolations();
				});
			screen.unmount();
		}
	});

	it("compact density fits at least 20% more cards in the same height", async () => {
		await page.viewport(1440, 900);
		const pitch = async (density: "comfortable" | "compact") => {
			const screen = await render(Harness, { density });
			const a = li("n0").getBoundingClientRect();
			const b = li("n1").getBoundingClientRect();
			const run = b.top - a.top;
			screen.unmount();
			return run;
		};
		// Same card content: the pitch (card plus gap) of the rows of one column.
		const roomy = await pitch("comfortable");
		const tight = await pitch("compact");
		expect(roomy / tight).toBeGreaterThanOrEqual(1.2);
	});

	it("compact keeps a 44px card target under a phone layout", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		await render(Harness, { density: "compact", height: 600 });
		const body = document.querySelector(".ca-kanban__body") as HTMLElement;
		expect(body.getBoundingClientRect().height).toBeGreaterThanOrEqual(touchTarget());
	});

	it("the default look is untouched: framed column, bordered card", async () => {
		await page.viewport(1440, 900);
		await render(Harness, { variant: "card" });
		expect(getComputedStyle(col("new")).borderTopWidth).not.toBe("0px");
		expect(getComputedStyle(li("n0")).borderTopWidth).not.toBe("0px");
	});
});

describe("Kanban moveVisibility=hover (#1042)", () => {
	const textRects = (el: HTMLElement) => {
		const out: DOMRect[] = [];
		const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
		for (let n = walker.nextNode(); n; n = walker.nextNode()) {
			if (!n.textContent?.trim()) continue;
			const range = document.createRange();
			range.selectNodeContents(n);
			out.push(...range.getClientRects());
		}
		return out;
	};
	const overlaps = (a: DOMRect, b: DOMRect) =>
		a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

	it("no text rectangle crosses the button at rest, hover or focus; height never changes", async () => {
		await page.viewport(1440, 900);
		await render(Harness, { moveVisibility: "hover" });
		for (const id of ["n0", "n1", "n2", "n3"]) {
			const card = li(id);
			const btn = card.querySelector(".ca-kanban__move") as HTMLElement;
			const h0 = card.getBoundingClientRect().height;
			const states: Array<() => Promise<void>> = [
				async () => {},
				async () => {
					await page.elementLocator(card).hover();
				},
				async () => {
					(card.querySelector(".ca-kanban__body") as HTMLElement).focus();
				},
			];
			for (const enter of states) {
				await enter();
				await frame();
				const b = btn.getBoundingClientRect();
				for (const r of textRects(card.querySelector(".ca-kanban__body") as HTMLElement))
					expect(overlaps(r, b), `${id} text under the button`).toBe(false);
				expect(card.getBoundingClientRect().height).toBe(h0);
			}
		}
	});

	it("the button is hidden at rest, shown on hover and focus, and stays in the tab order", async () => {
		await page.viewport(1440, 900);
		await render(Harness, { moveVisibility: "hover" });
		const card = li("n0");
		const btn = card.querySelector(".ca-kanban__move") as HTMLElement;
		await page.elementLocator(document.body).hover({ position: { x: 2, y: 2 } });
		expect(getComputedStyle(btn).opacity).toBe("0");
		expect(btn.getBoundingClientRect().width).toBe(28);
		await page.elementLocator(card).hover();
		await expect.poll(() => getComputedStyle(btn).opacity, { timeout: 5000 }).toBe("1");
		await page.elementLocator(document.body).hover({ position: { x: 2, y: 2 } });
		btn.focus();
		await expect.poll(() => getComputedStyle(btn).opacity, { timeout: 5000 }).toBe("1");
		expect(btn.tabIndex).toBeGreaterThanOrEqual(0);
	});

	it("on the phone layout the button stays in the row at the touch size", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		await render(Harness, { moveVisibility: "hover", height: 600 });
		const btn = document.querySelector(".ca-kanban__move") as HTMLElement;
		expect(getComputedStyle(btn).position).not.toBe("absolute");
		expect(btn.getBoundingClientRect().width).toBeGreaterThanOrEqual(touchTarget());
	});

	it("the default keeps the button in the row", async () => {
		await page.viewport(1440, 900);
		await render(Harness);
		const btn = li("n0").querySelector(".ca-kanban__move") as HTMLElement;
		expect(getComputedStyle(btn).position).not.toBe("absolute");
		expect(getComputedStyle(btn).opacity).toBe("1");
	});
});
