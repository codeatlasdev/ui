/// <reference types="@vitest/browser-playwright" />
import { afterEach, describe, expect, it, vi } from "vitest";
import { cdp } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { brand } from "../../../../tests/brand-fixture";
import BrandMark from "./BrandMark.svelte";

const svg = (c: HTMLElement) => c.querySelector("svg") as SVGSVGElement;
const glyphs = (c: HTMLElement) => [...c.querySelectorAll<SVGPathElement>("path")];
const bars = (c: HTMLElement) => glyphs(c).filter((p) => p.dataset.role === "bar");
const reduce = () =>
	cdp().send("Emulation.setEmulatedMedia", {
		features: [{ name: "prefers-reduced-motion", value: "reduce" }],
	});

afterEach(async () => {
	vi.useRealTimers();
	vi.restoreAllMocks();
	await cdp().send("Emulation.setEmulatedMedia", { features: [] });
	delete (document as { hidden?: boolean }).hidden;
});

describe("BrandMark glyphs", () => {
	it("draws the declared paths with data-role and data-order", async () => {
		const screen = await render(BrandMark, { brand });
		const found = glyphs(screen.container);
		expect(found).toHaveLength(7);
		for (const [i, g] of brand.mark.glyphs.entries()) {
			expect(found[i].getAttribute("d")).toBe(g.d);
			expect(found[i].getAttribute("fill-rule")).toBe(g.fillRule ?? null);
			expect(found[i].dataset.role).toBe(g.role);
			expect(found[i].dataset.order).toBe(String(g.order));
		}
		expect(svg(screen.container).getAttribute("viewBox")).toBe("0 0 100 80");
	});

	it("is aria-hidden without a label and role=img with one", async () => {
		const plain = await render(BrandMark, { brand });
		expect(svg(plain.container).getAttribute("aria-hidden")).toBe("true");
		expect(svg(plain.container).getAttribute("role")).toBeNull();
		const named = await render(BrandMark, { brand, label: "Acme" });
		expect(svg(named.container).getAttribute("role")).toBe("img");
		expect(svg(named.container).getAttribute("aria-label")).toBe("Acme");
		expect(svg(named.container).getAttribute("aria-hidden")).toBeNull();
		expect(await checkA11y(plain.container)).toHaveNoViolations();
		expect(await checkA11y(named.container)).toHaveNoViolations();
	});

	it("fills letters with the text color and bars with the brand color", async () => {
		const screen = await render(BrandMark, { brand });
		const [letter] = glyphs(screen.container);
		const [bar] = bars(screen.container);
		expect(getComputedStyle(letter).fill).not.toBe(getComputedStyle(bar).fill);
	});
});

describe("BrandMark moods", () => {
	it("printing blinks the bars with a stagger by order", async () => {
		const screen = await render(BrandMark, { brand, mood: "printing" });
		const found = bars(screen.container);
		for (const [i, bar] of found.entries()) {
			const cs = getComputedStyle(bar);
			expect(cs.animationName).toMatch(/ca-brand-blink$/);
			expect(cs.animationDirection).toBe("alternate");
			expect(cs.animationDuration).toBe("1s");
			expect(Number.parseFloat(cs.animationDelay)).toBeCloseTo(i * 0.15, 5);
		}
		expect(getComputedStyle(glyphs(screen.container)[0]).animationName).toBe("none");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("scanning dims the last letter and runs a 1s line", async () => {
		const screen = await render(BrandMark, { brand, mood: "scanning" });
		const letters = glyphs(screen.container).filter((p) => p.dataset.role === "letter");
		expect(getComputedStyle(letters[0]).opacity).toBe("1");
		expect(getComputedStyle(letters[1]).opacity).toBe("0.4");
		const scan = screen.container.querySelector(".ca-brand-mark__scan") as SVGElement;
		expect(getComputedStyle(scan).animationName).toMatch(/ca-brand-scan$/);
		expect(getComputedStyle(scan).animationDuration).toBe("1s");
	});

	it("breathing scales to 1.06 in 700ms and pulse rotates -2deg", async () => {
		const breathing = await render(BrandMark, { brand, mood: "breathing" });
		const b = getComputedStyle(svg(breathing.container));
		expect(b.animationName).toMatch(/ca-brand-breathe$/);
		expect(b.animationDuration).toBe("0.7s");
		const frames = svg(breathing.container).getAnimations()[0].effect as KeyframeEffect;
		expect(JSON.stringify(frames.getKeyframes())).toContain("scale(1.06)");
		const pulse = await render(BrandMark, { brand, mood: "pulse" });
		const frames2 = svg(pulse.container).getAnimations()[0].effect as KeyframeEffect;
		expect(JSON.stringify(frames2.getKeyframes())).toContain("rotate(-2deg)");
	});

	it("still and idle draw the mark at rest", async () => {
		const still = await render(BrandMark, { brand, mood: "printing", still: true });
		expect(svg(still.container).dataset.mood).toBe("idle");
		expect(svg(still.container).getAnimations({ subtree: true })).toHaveLength(0);
		const idle = await render(BrandMark, { brand });
		expect(idle.container.querySelector(".ca-brand-mark__scan")).toBeNull();
		expect(svg(idle.container).getAnimations({ subtree: true })).toHaveLength(0);
	});

	it("reduced motion: no transform and no animation on any glyph, in every mood", async () => {
		await reduce();
		for (const mood of ["printing", "scanning", "breathing", "pulse"] as const) {
			const screen = await render(BrandMark, { brand, mood });
			for (const el of [svg(screen.container), ...glyphs(screen.container)]) {
				const cs = getComputedStyle(el);
				expect(cs.transform, `${mood} ${el.tagName}`).toBe("none");
				expect(cs.animationName, `${mood} ${el.tagName}`).toBe("none");
			}
			screen.unmount();
		}
	});
});

describe("BrandMark mood=auto", () => {
	const mood = (c: HTMLElement) => svg(c).dataset.mood;

	it("starts on printing, changes mood every 3 to 5 s with one timer", async () => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		const screen = await render(BrandMark, { brand, mood: "auto" });
		expect(vi.getTimerCount()).toBe(1);
		expect(mood(screen.container)).toBe("printing");
		await vi.advanceTimersByTimeAsync(2999);
		expect(mood(screen.container)).toBe("printing");
		await vi.advanceTimersByTimeAsync(2001);
		expect(mood(screen.container)).not.toBe("printing");
		expect(vi.getTimerCount()).toBe(1);
		const second = mood(screen.container);
		await vi.advanceTimersByTimeAsync(5000);
		expect(mood(screen.container)).not.toBe(second);
		expect(vi.getTimerCount()).toBe(1);
	});

	it("pauses while the page is hidden and resumes when it is back", async () => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		await render(BrandMark, { brand, mood: "auto" });
		const hide = (hidden: boolean) => {
			Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
			document.dispatchEvent(new Event("visibilitychange"));
		};
		hide(true);
		expect(vi.getTimerCount()).toBe(0);
		hide(false);
		expect(vi.getTimerCount()).toBe(1);
	});

	it("clears its timer on unmount and never runs under reduced motion or still", async () => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		const screen = await render(BrandMark, { brand, mood: "auto" });
		screen.unmount();
		expect(vi.getTimerCount()).toBe(0);
		const still = await render(BrandMark, { brand, mood: "auto", still: true });
		expect(vi.getTimerCount()).toBe(0);
		still.unmount();
		await reduce();
		await render(BrandMark, { brand, mood: "auto" });
		expect(vi.getTimerCount()).toBe(0);
	});
});
