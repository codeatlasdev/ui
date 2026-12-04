/// <reference types="@vitest/browser-playwright" />
import { afterEach, describe, expect, it } from "vitest";
import { cdp } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { brand } from "../../../../tests/brand-fixture";
import PrintMark from "./PrintMark.svelte";

const bars = (c: HTMLElement) => [...c.querySelectorAll<SVGPathElement>("path")];

afterEach(() => cdp().send("Emulation.setEmulatedMedia", { features: [] }));

describe("PrintMark", () => {
	it("draws only the bar glyphs, in the brand's geometry", async () => {
		const screen = await render(PrintMark, { brand });
		const found = bars(screen.container);
		const declared = brand.mark.glyphs.filter((g) => g.role === "bar");
		expect(found.map((b) => b.getAttribute("d"))).toEqual(declared.map((g) => g.d));
		expect(found.every((b) => b.dataset.role === "bar")).toBe(true);
	});

	it("runs a 1.6s infinite cycle with 0.12s between bars", async () => {
		const screen = await render(PrintMark, { brand });
		for (const [i, bar] of bars(screen.container).entries()) {
			const cs = getComputedStyle(bar);
			expect(cs.animationName).toMatch(/ca-print-bar$/);
			expect(cs.animationDuration).toBe("1.6s");
			expect(cs.animationIterationCount).toBe("infinite");
			expect(Number.parseFloat(cs.animationDelay)).toBeCloseTo(i * 0.12, 5);
		}
	});

	it("grows each bar with scaleY 0 to 1 by 40%, holds to 72%, then fades", async () => {
		const screen = await render(PrintMark, { brand });
		const frames = (bars(screen.container)[0].getAnimations()[0].effect as KeyframeEffect)
			.getKeyframes()
			.map((f) => [f.offset, f.transform, f.opacity]);
		expect(frames).toEqual([
			[0, "scaleY(0)", "1"],
			[0.4, "scaleY(1)", "1"],
			[0.72, "scaleY(1)", "1"],
			[1, "scaleY(1)", "0"],
		]);
	});

	it("is aria-hidden without a label and role=img with one", async () => {
		const plain = await render(PrintMark, { brand });
		const svg = plain.container.querySelector("svg") as SVGElement;
		expect(svg.getAttribute("aria-hidden")).toBe("true");
		const named = await render(PrintMark, { brand, label: "Loading orders" });
		const n = named.container.querySelector("svg") as SVGElement;
		expect([n.getAttribute("role"), n.getAttribute("aria-label")]).toEqual([
			"img",
			"Loading orders",
		]);
		expect(await checkA11y(plain.container)).toHaveNoViolations();
		expect(await checkA11y(named.container)).toHaveNoViolations();
	});

	it("reduced motion shows the finished mark: scaleY(1), no animation", async () => {
		await cdp().send("Emulation.setEmulatedMedia", {
			features: [{ name: "prefers-reduced-motion", value: "reduce" }],
		});
		const screen = await render(PrintMark, { brand });
		for (const bar of bars(screen.container)) {
			const cs = getComputedStyle(bar);
			expect(cs.animationName).toBe("none");
			expect(["none", "matrix(1, 0, 0, 1, 0, 0)"]).toContain(cs.transform);
			expect(cs.opacity).toBe("1");
		}
	});
});
