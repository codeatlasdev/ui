import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-svelte";
import { contrast, over, type RGBA, rgba } from "../../../tests/contrast-probe";
import DisabledMatrix from "./DisabledMatrix.test.svelte";

/** Colour of `el` with the elements behind it composited, walking up to the document. */
function effectiveBackground(el: Element): number[] {
	const layers: RGBA[] = [];
	for (let n: Element | null = el; n; n = n.parentElement) {
		const bg = rgba(getComputedStyle(n).backgroundColor);
		if (bg[3] > 0) layers.push(bg);
	}
	const body = rgba(getComputedStyle(document.body).backgroundColor);
	let out: number[] = body[3] === 0 ? [255, 255, 255] : body;
	for (const l of layers.reverse()) out = over(l, out);
	return out;
}

/** Elements that directly hold a text node. */
function textElements(root: Element): HTMLElement[] {
	const out: HTMLElement[] = [];
	const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
	for (let n = walker.nextNode(); n; n = walker.nextNode())
		if (n.textContent?.trim() && n.parentElement) out.push(n.parentElement);
	return [...new Set(out)];
}

describe("disabled controls (#19)", () => {
	it("no element that carries text is dimmed with opacity", async () => {
		const screen = await render(DisabledMatrix);
		const root = screen.container.querySelector('[data-testid="disabled-matrix"]')!;
		const dimmed: string[] = [];
		for (const el of textElements(root)) {
			// The opacity of an element multiplies through its ancestors up to the matrix root.
			for (let n: Element | null = el; n && n !== root; n = n.parentElement)
				if (getComputedStyle(n).opacity !== "1")
					dimmed.push(`${n.tagName.toLowerCase()}.${[...n.classList].join(".")}`);
		}
		expect(dimmed).toEqual([]);
	});

	it("every disabled button variant draws its label >= 3:1 over its real fill", async () => {
		const screen = await render(DisabledMatrix);
		const buttons = [...screen.container.querySelectorAll<HTMLElement>(".ca-btn:disabled")];
		expect(buttons.length).toBeGreaterThanOrEqual(5);
		for (const b of buttons) {
			const fg = rgba(getComputedStyle(b).color);
			const bg = effectiveBackground(b);
			expect(contrast(fg, bg), b.className).toBeGreaterThanOrEqual(3);
		}
	});
});
