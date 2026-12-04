import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import Harness from "./FocusEngine.test.svelte";

// The focus engine: one ring, drawn the way the control is shaped.
// A control with a visible border turns that border into the ring's inner edge (one edge, no gap); a filled one
// keeps the gap ring; a panel or region focused by script draws no ring; a ring never reshapes what it surrounds.

const el = (id: string) => document.getElementById(id) as HTMLElement;
const ring = (id: string) => getComputedStyle(el(id));
/** A token resolved to the computed colour a property shows it as (oklch stays oklch). */
const tokenColor = (name: string) => {
	const probe = document.createElement("i");
	probe.style.backgroundColor = `var(${name})`;
	document.body.append(probe);
	const c = getComputedStyle(probe).backgroundColor;
	probe.remove();
	return c;
};
/** The keyboard highlight: a fill in the ring colour, the label in its contrast colour, no ring. */
const expectHighlight = (item: HTMLElement) => {
	const cs = getComputedStyle(item);
	expect(cs.backgroundColor).toBe(tokenColor("--ca-focus-ring"));
	expect(cs.color).toBe(tokenColor("--ca-focus-ring-contrast"));
	expect(cs.outlineStyle).toBe("none");
};

/** Keyboard modality, then focus: what a key press or a layer moving focus after one produces. */
async function keyFocus(id: string) {
	await userEvent.keyboard("{Shift>}{/Shift}");
	el(id).focus();
	expect(el(id).matches(":focus-visible")).toBe(true);
}

describe("focus engine", () => {
	it("a filled button keeps the gap ring", async () => {
		await render(Harness);
		await keyFocus("filled");
		expect(ring("filled").outlineStyle).toBe("solid");
		expect(ring("filled").outlineOffset).toBe("2px");
	});

	for (const id of ["outlined", "icon-outlined", "card"]) {
		it(`${id}: the border is the ring's inner edge, no second edge`, async () => {
			await render(Harness);
			await keyFocus(id);
			const cs = ring(id);
			expect(cs.outlineStyle).toBe("solid");
			expect(cs.outlineOffset).toBe("0px");
			// The border eases to the ring colour (the card animates its border on hover and focus alike).
			await expect.poll(() => ring(id).borderTopColor).toBe(cs.outlineColor);
		});
	}

	it("a dialog panel or a region focused by script draws no ring", async () => {
		await render(Harness);
		await keyFocus("panel");
		expect(ring("panel").outlineStyle).toBe("none");
		await keyFocus("region");
		expect(ring("region").outlineStyle).toBe("none");
	});

	it("a list that keeps focus and moves aria-activedescendant keeps its ring (it is the Tab stop)", async () => {
		await render(Harness);
		await keyFocus("choices");
		expect(ring("choices").outlineStyle).toBe("solid");
	});

	it("a heading or a plain surface focused by script draws no ring", async () => {
		await render(Harness);
		await keyFocus("heading");
		expect(ring("heading").outlineStyle).toBe("none");
		await keyFocus("surface");
		expect(ring("surface").outlineStyle).toBe("none");
	});

	it("a roving item with any role keeps its ring (a canvas node is a group)", async () => {
		await render(Harness);
		await keyFocus("node");
		expect(ring("node").outlineStyle).toBe("solid");
	});

	it("a roving option focused by script still shows focus: the item highlight", async () => {
		await render(Harness);
		await keyFocus("option");
		expect(el("option").hasAttribute("data-highlighted")).toBe(false);
		expectHighlight(el("option"));
	});

	it("an element without corners of its own gets a soft ring, a link included", async () => {
		await render(Harness);
		await keyFocus("cell");
		expect(Number.parseFloat(ring("cell").borderTopLeftRadius)).toBeGreaterThan(0);
		await keyFocus("link");
		expect(ring("link").outlineStyle).toBe("solid");
	});
});

// The real composites, reached from the keyboard: each shows where focus is (WCAG 2.4.7).
describe("focus engine: composites by keyboard", () => {
	it("ChoiceList: the focused list draws the ring", async () => {
		const { render: r } = await import("vitest-browser-svelte");
		const { default: Composites } = await import("./FocusComposites.test.svelte");
		await r(Composites, { kind: "choices" });
		await userEvent.keyboard("{Tab}");
		const list = document.activeElement as HTMLElement;
		expect(list.getAttribute("role")).toBe("listbox");
		await userEvent.keyboard("{ArrowDown}");
		expect(getComputedStyle(list).outlineStyle).toBe("solid");
	});

	it("TreeView: the focused row draws the ring after an arrow key", async () => {
		const { render: r } = await import("vitest-browser-svelte");
		const { default: Composites } = await import("./FocusComposites.test.svelte");
		await r(Composites, { kind: "tree" });
		await userEvent.keyboard("{Tab}");
		await userEvent.keyboard("{ArrowDown}");
		const item = document.activeElement as HTMLElement;
		expect(item.getAttribute("role")).toBe("treeitem");
		const row = (item.querySelector(".ca-tree__row") ?? item) as HTMLElement;
		expect(getComputedStyle(row).outlineStyle).toBe("solid");
	});
});

// #1670: the selection controls draw one edge, a list or menu item under the keyboard is a solid fill,
// and a scroller draws its ring inside (overflow would clip it outside).
describe("focus engine: controls, items, scrollers", () => {
	const mount = async () => {
		const { render: r } = await import("vitest-browser-svelte");
		const { default: Controls } = await import("./FocusControls.test.svelte");
		return r(Controls);
	};
	const flush = (box: HTMLElement) => {
		const cs = getComputedStyle(box);
		expect(cs.outlineStyle).toBe("solid");
		expect(cs.outlineOffset).toBe("0px");
		return cs;
	};
	const keyTo = async (target: HTMLElement) => {
		await userEvent.keyboard("{Shift>}{/Shift}");
		target.focus();
		expect(target.matches(":focus-visible")).toBe(true);
	};

	it("unchecked checkbox, radio, radio card, chip: the border is the ring's edge", async () => {
		const screen = await mount();
		const pair = (input: string, box: string): [HTMLElement, HTMLElement] => [
			screen.container.querySelector(input) as HTMLElement,
			screen.container.querySelector(box) as HTMLElement,
		];
		const boxes = [
			pair("#cb-off", ".ca-checkbox"),
			pair(
				".ca-radio-item input:not(:checked)",
				".ca-radio-item .ca-radio-input[data-state='unchecked']"
			),
			pair(".ca-radio-card input:not(:checked)", ".ca-radio-card[data-state='unchecked']"),
			pair(
				".ca-chip-group__chip input:not(:checked)",
				".ca-chip-group__chip[data-state='unchecked']"
			),
		];
		for (const [input, box] of boxes) {
			await keyTo(input);
			const cs = flush(box);
			await expect.poll(() => getComputedStyle(box).borderTopColor).toBe(cs.outlineColor);
		}
	});

	it("a checked checkbox is filled with the ring colour: it keeps the gap", async () => {
		const screen = await mount();
		await keyTo(screen.container.querySelector("#cb-on") as HTMLElement);
		const box = screen.container.querySelectorAll<HTMLElement>(".ca-checkbox")[1];
		expect(getComputedStyle(box).outlineOffset).toBe("2px");
	});

	it("a checked radio, radio card or chip group chip is already drawn in the ring colour: it keeps the gap", async () => {
		const screen = await mount();
		const pairs: [string, string][] = [
			[".ca-radio-item input:checked", ".ca-radio-item .ca-radio-input[data-state='checked']"],
			[".ca-radio-card input:checked", ".ca-radio-card[data-state='checked']"],
			[".ca-chip-group__chip input:checked", ".ca-chip-group__chip[data-state='checked']"],
		];
		for (const [input, box] of pairs) {
			await keyTo(screen.container.querySelector(input) as HTMLElement);
			const cs = getComputedStyle(screen.container.querySelector(box) as HTMLElement);
			expect(cs.outlineStyle, box).toBe("solid");
			expect(cs.outlineOffset, box).toBe("2px");
		}
	});

	it("a clickable chip: one edge", async () => {
		const screen = await mount();
		const chip = screen.container.querySelector("#chip") as HTMLElement;
		await keyTo(chip);
		flush(chip);
	});

	it("keyboard: the active option is a solid fill in the ring colour, its text in the contrast colour", async () => {
		const screen = await mount();
		const opt = screen.container.querySelector("#opt-hi") as HTMLElement;
		const ringColor = getComputedStyle(document.documentElement)
			.getPropertyValue("--ca-focus-ring")
			.trim();
		const probe = document.createElement("div");
		probe.style.background = ringColor;
		document.body.append(probe);
		const want = getComputedStyle(probe).backgroundColor;
		probe.remove();
		expect(getComputedStyle(opt).backgroundColor).toBe(want);
		const hint = opt.querySelector(".hint") as HTMLElement;
		expect(getComputedStyle(hint).color).toBe(getComputedStyle(opt).color);
		expect(getComputedStyle(opt).color).not.toBe(
			getComputedStyle(screen.container.querySelector("#opt-lo") as HTMLElement).color
		);
	});

	it("pointer: the active option keeps its soft fill", async () => {
		document.documentElement.setAttribute("data-ca-focus", "pointer");
		try {
			const screen = await mount();
			const opt = screen.container.querySelector("#opt-hi") as HTMLElement;
			const lo = screen.container.querySelector("#opt-lo") as HTMLElement;
			expect(getComputedStyle(opt).backgroundColor).toBe(getComputedStyle(lo).backgroundColor);
		} finally {
			document.documentElement.removeAttribute("data-ca-focus");
		}
	});

	it("a menu item under the keyboard is the same solid fill, no ring", async () => {
		const screen = await mount();
		const item = screen.container.querySelector("#item") as HTMLElement;
		await keyTo(item);
		expectHighlight(item);
	});

	it("a focusable scroller draws its ring inside", async () => {
		const screen = await mount();
		const sc = screen.container.querySelector("#scroller") as HTMLElement;
		await expect.poll(() => sc.tabIndex).toBe(0);
		await keyTo(sc);
		expect(Number.parseFloat(getComputedStyle(sc).outlineOffset)).toBeLessThan(0);
	});
});
