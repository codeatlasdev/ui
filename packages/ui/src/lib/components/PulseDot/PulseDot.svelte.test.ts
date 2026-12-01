import { afterEach, describe, expect, it } from "vitest";
import { cdp } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { q } from "../../../../tests/dom";
import PulseDot from "./PulseDot.svelte";

afterEach(() => cdp().send("Emulation.setEmulatedMedia", { features: [] }));

const ring = (root: HTMLElement) =>
	q(root, ".ca-pulse-dot")
		.getAnimations({ subtree: true })
		.filter((a) => (a.effect as KeyframeEffect).pseudoElement === "::after");

describe("PulseDot (#1462)", () => {
	it("is a named image, and decorative hides it", async () => {
		const screen = await render(PulseDot, { status: "error", label: "Down" });
		await expect.element(screen.getByRole("img", { name: "Down" })).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		const hidden = await render(PulseDot, { decorative: true });
		expect(q(hidden.container, ".ca-pulse-dot").getAttribute("aria-hidden")).toBe("true");
		expect(q(hidden.container, ".ca-pulse-dot").getAttribute("role")).toBeNull();
	});

	it("pulses its ring while on screen", async () => {
		const screen = await render(PulseDot, { label: "Live" });
		await expect.poll(() => ring(screen.container).length).toBe(1);
		const [a] = ring(screen.container);
		const frames = (a.effect as KeyframeEffect).getKeyframes();
		expect(
			frames.every((f) =>
				Object.keys(f).every((k) =>
					["opacity", "transform", "offset", "easing", "composite", "computedOffset"].includes(k)
				)
			)
		).toBe(true);
		expect(a.effect?.getComputedTiming().iterations).toBe(Number.POSITIVE_INFINITY);
	});

	it("does not pulse with pulse off", async () => {
		const screen = await render(PulseDot, { label: "Live", pulse: false });
		await new Promise((r) => requestAnimationFrame(() => r(null)));
		expect(ring(screen.container)).toHaveLength(0);
	});

	it("does not pulse while it is off screen", async () => {
		const screen = await render(PulseDot, { label: "Live" });
		await expect.poll(() => ring(screen.container).length).toBe(1);
		const dot = q(screen.container, ".ca-pulse-dot");
		dot.style.position = "fixed";
		dot.style.insetInlineStart = "-200px";
		await expect.poll(() => ring(screen.container).length).toBe(0);
	});

	it("does not pulse under reduced motion", async () => {
		await cdp().send("Emulation.setEmulatedMedia", {
			features: [{ name: "prefers-reduced-motion", value: "reduce" }],
		});
		const screen = await render(PulseDot, { label: "Live" });
		await new Promise((r) => requestAnimationFrame(() => r(null)));
		await new Promise((r) => requestAnimationFrame(() => r(null)));
		expect(ring(screen.container)).toHaveLength(0);
	});
});
