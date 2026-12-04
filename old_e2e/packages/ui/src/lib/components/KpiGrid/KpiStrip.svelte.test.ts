import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { q } from "../../../../tests/dom";
import Harness from "./KpiGridHarness.test.svelte";
import Skeleton from "./KpiSkeleton.test.svelte";

const HINT = "4 deals · 0 new in 14 days";
const strip = (c: HTMLElement) => q(c, ".ca-kpi-grid--strip");
const cells = (c: HTMLElement) => [...c.querySelectorAll<HTMLElement>(".ca-kpi")];

describe("KpiGrid variant=strip (#991)", () => {
	it("4 indicators are one surface at most 96px high at 1280px", async () => {
		const screen = await render(Harness, {
			count: 4,
			variant: "strip",
			hint: HINT,
			width: "1232px",
		});
		const root = strip(screen.container);
		expect(root.getBoundingClientRect().height).toBeLessThanOrEqual(96);
		const tops = new Set(
			cells(screen.container).map((c) => Math.round(c.getBoundingClientRect().top))
		);
		expect(tops.size, "one row").toBe(1);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("at 328px (a 360px phone) it is 2 x 2 with no sideways scroll", async () => {
		const screen = await render(Harness, {
			count: 4,
			variant: "strip",
			hint: HINT,
			width: "328px",
		});
		const rects = cells(screen.container).map((c) => c.getBoundingClientRect());
		expect(new Set(rects.map((r) => Math.round(r.top))).size).toBe(2);
		expect(new Set(rects.map((r) => Math.round(r.left))).size).toBe(2);
		const root = strip(screen.container);
		expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth);
		expect(screen.container.ownerDocument.documentElement.scrollWidth).toBeLessThanOrEqual(
			screen.container.ownerDocument.documentElement.clientWidth
		);
	});

	it("an odd count keeps 2 columns and the last cell takes the whole last row", async () => {
		const screen = await render(Harness, {
			count: 3,
			variant: "strip",
			hint: HINT,
			width: "328px",
		});
		const [a, b, c] = cells(screen.container).map((x) => x.getBoundingClientRect());
		expect(Math.round(a.top)).toBe(Math.round(b.top));
		expect(c.top).toBeGreaterThan(a.top);
		expect(Math.round(c.width)).toBeGreaterThan(Math.round(a.width * 1.9));
	});

	it("the cells are flat: dividers between them, no fill, shadow or radius of their own", async () => {
		const screen = await render(Harness, {
			count: 4,
			variant: "strip",
			hint: HINT,
			width: "1232px",
		});
		const [first, second] = cells(screen.container);
		const cs = getComputedStyle(second);
		expect(cs.borderInlineStartWidth).toBe("1px");
		expect(cs.boxShadow).toBe("none");
		expect(cs.backgroundColor).toBe("rgba(0, 0, 0, 0)");
		expect(cs.borderRadius).toBe("0px");
		// The first cell's divider is clipped by the surface: only lines between cells show.
		const root = strip(screen.container).getBoundingClientRect();
		expect(first.getBoundingClientRect().left).toBeLessThan(root.left + 1);
		expect(getComputedStyle(strip(screen.container)).overflow).toBe("hidden");
	});

	it("cards stay the default: each tile keeps its own surface", async () => {
		const screen = await render(Harness, { count: 4, width: "1232px" });
		expect(screen.container.querySelector(".ca-kpi-grid--strip")).toBeNull();
		expect(getComputedStyle(cells(screen.container)[0]).borderRadius).not.toBe("0px");
	});
});

describe("KpiSkeleton (#991)", () => {
	it("each placeholder is as tall as the loaded card, in cards and strip", async () => {
		for (const variant of ["cards", "strip"] as const) {
			const screen = await render(Skeleton, { variant });
			const loading = cells(screen.container)[0].getBoundingClientRect().height;
			const loaded = cells(screen.container)[4].getBoundingClientRect().height;
			expect(loading, variant).toBeGreaterThan(0);
			expect(Math.abs(loading - loaded), variant).toBeLessThanOrEqual(1);
			expect(cells(screen.container)[0].getAttribute("aria-busy")).toBe("true");
			screen.unmount();
		}
	});
});
