import { afterEach, describe, expect, it } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import Harness from "./MessageBubble.test.svelte";

// #829: a sent bubble is an area of text, so by default it takes a tonal brand tint with the primary
// text colour; the saturated brand fill (which, on a mid-tone brand, no text colour reads comfortably on)
// is `variant="solid"`, for a short label-like message.
const paint = (expr: string) => {
	const probe = document.createElement("div");
	probe.style.cssText = `color:${expr}`;
	document.body.append(probe);
	const c = getComputedStyle(probe).color;
	probe.remove();
	return c;
};
const bubble = (c: Element) => c.querySelector(".ca-bubble") as HTMLElement;

describe("bubble tonal (#829)", () => {
	afterEach(() => document.documentElement.classList.remove("dark"));

	for (const scheme of ["light", "dark"] as const)
		it(`${scheme}: sent bubble is a tint with primary text`, async () => {
			if (scheme === "dark") document.documentElement.classList.add("dark");
			const screen = await render(Harness, {
				props: { direction: "out", time: "14:32", status: "read" },
			});
			const b = bubble(screen.container);
			const cs = getComputedStyle(b);
			expect(cs.color).toBe(paint("var(--ca-text-primary)"));
			expect(cs.backgroundColor).not.toBe(paint("var(--ca-brand-fill)"));
			expect(cs.backgroundImage).not.toBe("none");
			expect(await checkA11y(screen.container)).toHaveNoViolations();
		});

	it("solid keeps the brand fill", async () => {
		const screen = await render(Harness, {
			props: { direction: "out", variant: "solid", time: "14:32" },
		});
		const cs = getComputedStyle(bubble(screen.container));
		expect(cs.backgroundColor).toBe(paint("var(--ca-brand-fill)"));
		expect(cs.color).toBe(paint("var(--ca-brand-contrast)"));
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});
