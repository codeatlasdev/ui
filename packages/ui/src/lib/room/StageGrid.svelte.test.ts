import { describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import { bestFit, spotlightLayout } from "./layout.js";
import Harness from "./StageGridHarness.test.svelte";

// #668: the stage: best-fit grid, spotlight, keyboard, overflow.
const people = (n: number) =>
	Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Person ${i}` }));
const tiles = (c: HTMLElement) => Array.from(c.querySelectorAll<HTMLElement>("[data-stage-tile]"));
const cells = (c: HTMLElement) => Array.from(c.querySelectorAll<HTMLElement>("[data-stage-key]"));
const size = (el: Element) => {
	const r = el.getBoundingClientRect();
	return { w: Math.round(r.width), h: Math.round(r.height) };
};
const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

describe("StageGrid gallery (#668)", () => {
	it("sizes every tile to the best fit and does not scroll", async () => {
		const screen = await render(Harness, { tiles: people(7), width: 800, height: 450 });
		const fit = bestFit(7, { width: 800, height: 450 }, { aspect: 16 / 9, gap: 8 });
		await expect.poll(() => cells(screen.container).length).toBe(7);
		for (const cell of cells(screen.container))
			expect(size(cell)).toEqual({ w: fit.width, h: fit.height });
		const stage = screen.container.querySelector(".ca-stage") as HTMLElement;
		expect(stage.scrollWidth).toBeLessThanOrEqual(stage.clientWidth);
		expect(stage.scrollHeight).toBeLessThanOrEqual(stage.clientHeight);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("lays out again when the box is resized", async () => {
		const screen = await render(Harness, { tiles: people(4), width: 800, height: 450 });
		await expect.poll(() => cells(screen.container).length).toBe(4);
		const before = size(cells(screen.container)[0]);
		(screen.container.querySelector("#box") as HTMLElement).style.width = "400px";
		const fit = bestFit(4, { width: 400, height: 450 }, { aspect: 16 / 9, gap: 8 });
		await expect.poll(() => size(cells(screen.container)[0]).w).toBe(fit.width);
		expect(fit.width).toBeLessThan(before.w);
	});

	it("honours aspect 1/1 squares", async () => {
		const screen = await render(Harness, { tiles: people(4), aspect: "1/1" });
		await expect.poll(() => cells(screen.container).length).toBe(4);
		const s = size(cells(screen.container)[0]);
		expect(s.w).toBe(s.h);
	});

	it("keeps the order when the list is reordered, and puts a newcomer last", async () => {
		const screen = await render(Harness, { tiles: people(3) });
		const ids = () => cells(screen.container).map((c) => c.dataset.stageKey);
		await expect.poll(ids).toEqual(["p0", "p1", "p2"]);
		await screen.rerender({ tiles: [people(4)[3], ...people(3).reverse()] });
		await expect.poll(ids).toEqual(["p0", "p1", "p2", "p3"]);
	});

	it("follows the list order with stable off", async () => {
		const screen = await render(Harness, { tiles: people(3), stable: false });
		await screen.rerender({ tiles: people(3).reverse(), stable: false });
		await expect
			.poll(() => cells(screen.container).map((c) => c.dataset.stageKey))
			.toEqual(["p2", "p1", "p0"]);
	});

	it("summarizes what does not fit as a +N tile named for assistive tech", async () => {
		const screen = await render(Harness, {
			tiles: people(12),
			width: 640,
			height: 360,
			minTileWidth: 200,
		});
		await expect
			.element(screen.getByRole("group", { name: /^\d+ more participants$/ }))
			.toBeVisible();
		const shown = tiles(screen.container).length;
		expect(shown).toBeGreaterThan(0);
		expect(shown).toBeLessThan(12);
		const label = screen.container.querySelector(".ca-stage__more")?.getAttribute("aria-label");
		expect(label).toBe(`${12 - shown} more participants`);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("maxTiles caps the tiles shown", async () => {
		const screen = await render(Harness, { tiles: people(10), maxTiles: 4 });
		await expect.poll(() => tiles(screen.container).length).toBe(3);
		await expect.element(screen.getByText("+7")).toBeVisible();
	});
});

describe("StageGrid spotlight (#668)", () => {
	it("shows the focused tile large and the rest in a strip below", async () => {
		const screen = await render(Harness, {
			tiles: people(5),
			layout: "spotlight",
			focusKey: "p2",
			width: 800,
			height: 450,
		});
		const s = spotlightLayout({ width: 800, height: 450 }, { aspect: 16 / 9, gap: 8 });
		const main = screen.container.querySelector('[data-stage-key="p2"]') as HTMLElement;
		await expect.poll(() => size(main).w).toBe(s.main.width);
		const other = screen.container.querySelector('[data-stage-key="p0"]') as HTMLElement;
		expect(size(other)).toEqual({ w: s.strip.width, h: s.strip.height });
		expect(
			Math.round(other.getBoundingClientRect().top - main.getBoundingClientRect().bottom)
		).toBe(8);
		expect(main.hasAttribute("data-focused")).toBe(true);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("puts the strip beside the focused tile in sidebar", async () => {
		const screen = await render(Harness, {
			tiles: people(3),
			layout: "sidebar",
			focusKey: "p0",
			width: 800,
			height: 450,
		});
		const main = screen.container.querySelector('[data-stage-key="p0"]') as HTMLElement;
		const other = screen.container.querySelector('[data-stage-key="p1"]') as HTMLElement;
		await expect.poll(() => size(other).w).toBeGreaterThan(0);
		expect(
			Math.round(other.getBoundingClientRect().left - main.getBoundingClientRect().right)
		).toBe(8);
	});

	it("focuses the first tile when focusKey names nobody", async () => {
		const screen = await render(Harness, { tiles: people(3), layout: "spotlight", focusKey: "zz" });
		await expect
			.poll(() => screen.container.querySelector("[data-focused]")?.getAttribute("data-stage-key"))
			.toBe("p0");
	});
});

describe("StageGrid keyboard (#668)", () => {
	it("is one tab stop and arrows move between tiles", async () => {
		const screen = await render(Harness, { tiles: people(4), width: 800, height: 450 });
		await expect.poll(() => tiles(screen.container).length).toBe(4);
		await expect.poll(() => tiles(screen.container).filter((t) => t.tabIndex === 0).length).toBe(1);
		tiles(screen.container)[0].focus();
		await userEvent.keyboard("{ArrowRight}");
		expect(document.activeElement).toBe(tiles(screen.container)[1]);
		await userEvent.keyboard("{End}");
		expect(document.activeElement).toBe(tiles(screen.container)[3]);
		await userEvent.keyboard("{Home}");
		expect(document.activeElement).toBe(tiles(screen.container)[0]);
		await userEvent.keyboard("{ArrowLeft}");
		expect(document.activeElement).toBe(tiles(screen.container)[0]);
	});

	it("ArrowDown moves one row down in the gallery", async () => {
		const screen = await render(Harness, { tiles: people(4), width: 800, height: 450 });
		await expect.poll(() => tiles(screen.container).length).toBe(4);
		const fit = bestFit(4, { width: 800, height: 450 }, { aspect: 16 / 9, gap: 8 });
		expect(fit.cols).toBe(2);
		tiles(screen.container)[0].focus();
		await userEvent.keyboard("{ArrowDown}");
		expect(document.activeElement).toBe(tiles(screen.container)[2]);
		await userEvent.keyboard("{ArrowUp}");
		expect(document.activeElement).toBe(tiles(screen.container)[0]);
	});

	it("Enter focuses a tile and Enter again clears it", async () => {
		const onfocuschange = vi.fn();
		const screen = await render(Harness, { tiles: people(3), onfocuschange });
		await expect.poll(() => tiles(screen.container).length).toBe(3);
		tiles(screen.container)[1].focus();
		await userEvent.keyboard("{Enter}");
		expect(onfocuschange).toHaveBeenLastCalledWith("p1");
		await expect
			.poll(() => screen.container.querySelector("[data-focused]")?.getAttribute("data-stage-key"))
			.toBe("p1");
		await userEvent.keyboard("{Enter}");
		expect(onfocuschange).toHaveBeenLastCalledWith(undefined);
	});

	it("f toggles full screen on the focused tile, and a null key turns it off", async () => {
		Object.defineProperty(document, "fullscreenEnabled", { value: true, configurable: true });
		const request = vi
			.spyOn(HTMLElement.prototype, "requestFullscreen")
			.mockImplementation(async () => {});
		try {
			const screen = await render(Harness, { tiles: people(2) });
			await expect.poll(() => tiles(screen.container).length).toBe(2);
			tiles(screen.container)[1].focus();
			await userEvent.keyboard("f");
			expect(request).toHaveBeenCalledTimes(1);
			expect(request.mock.contexts[0]).toBe(cells(screen.container)[1]);
			const off = await render(Harness, { tiles: people(2), fullscreenKey: null });
			await expect.poll(() => tiles(off.container).length).toBe(2);
			tiles(off.container)[0].focus();
			await userEvent.keyboard("f");
			expect(request).toHaveBeenCalledTimes(1);
		} finally {
			request.mockRestore();
			Reflect.deleteProperty(document, "fullscreenEnabled");
		}
	});

	it("shows a visible focus ring on the focused tile", async () => {
		const screen = await render(Harness, { tiles: people(2) });
		await expect.poll(() => tiles(screen.container).length).toBe(2);
		await userEvent.tab();
		const t = tiles(screen.container)[0];
		expect(document.activeElement).toBe(t);
		await frame();
		expect(getComputedStyle(t).outlineStyle).toBe("solid");
		expect(parseFloat(getComputedStyle(t).outlineWidth)).toBeGreaterThan(0);
	});
});

describe("StageGrid in low performance mode (#668)", () => {
	it("works under data-ca-perf=low with no backdrop-filter", async () => {
		document.documentElement.setAttribute("data-ca-perf", "low");
		try {
			const screen = await render(Harness, {
				tiles: people(4).map((p) => ({ ...p, speaking: true })),
			});
			await expect.poll(() => tiles(screen.container).length).toBe(4);
			for (const el of Array.from(screen.container.querySelectorAll("*"))) {
				const f = getComputedStyle(el).backdropFilter;
				expect(f === "none" || f === "").toBe(true);
			}
			expect(await checkA11y(screen.container)).toHaveNoViolations();
		} finally {
			document.documentElement.removeAttribute("data-ca-perf");
		}
	});
});
