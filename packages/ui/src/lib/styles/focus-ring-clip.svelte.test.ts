import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import ChipRow from "../components/Chip/ChipRow.test.svelte";
import Segmented from "../components/ToggleGroup/SegmentedControlHarness.test.svelte";

// #1229: a strip that scrolls sideways clips on every side (any `overflow` but `visible` does), so a
// ring drawn outside its first item is cut wherever the strip has no padding for it. The ring of a
// focused item must fit inside the strip's padding box.
function ringInside(item: HTMLElement, strip: HTMLElement) {
	const cs = getComputedStyle(item);
	const out = Number.parseFloat(cs.outlineWidth) + Number.parseFloat(cs.outlineOffset);
	const i = item.getBoundingClientRect();
	const s = strip.getBoundingClientRect();
	const ss = getComputedStyle(strip);
	const bl = Number.parseFloat(ss.borderLeftWidth);
	const bt = Number.parseFloat(ss.borderTopWidth);
	const box = { l: s.left + bl, t: s.top + bt, r: s.right - bl, b: s.bottom - bt };
	return (
		i.left - out >= box.l - 0.5 &&
		i.top - out >= box.t - 0.5 &&
		i.right + out <= box.r + 0.5 &&
		i.bottom + out <= box.b + 0.5
	);
}

async function tabInto(container: HTMLElement) {
	const before = document.createElement("button");
	before.textContent = "before";
	container.prepend(before);
	before.focus();
	await userEvent.tab();
	return document.activeElement as HTMLElement;
}

describe("focus ring inside scrolling strips (#1229)", () => {
	it("ChipRow: the first chip's ring is whole", async () => {
		await page.viewport(1280, 720);
		const screen = await render(ChipRow);
		const chip = await tabInto(screen.container);
		expect(chip.matches(".ca-chip:focus-visible")).toBe(true);
		expect(ringInside(chip, chip.closest(".ca-chip-row") as HTMLElement)).toBe(true);
	});

	it("SegmentedControl: the selected segment's ring is whole", async () => {
		await page.viewport(1280, 720);
		const screen = await render(Segmented, { "aria-label": "Range", initial: "day" });
		const item = await tabInto(screen.container);
		expect(item.matches(".ca-seg__item:focus-visible")).toBe(true);
		expect(ringInside(item, item.closest(".ca-seg") as HTMLElement)).toBe(true);
	});
});
