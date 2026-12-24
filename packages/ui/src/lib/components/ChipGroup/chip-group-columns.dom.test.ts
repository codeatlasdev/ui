import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { applySheet } from "../../../../tests/_helpers/dom-layer/sheet.ts";
import ChipGroup from "./ChipGroup.svelte";

const view = (window as unknown as { happyDOM: { setViewport(v: { width: number }): void } })
	.happyDOM;

describe("the phone columns of a chip group", () => {
	let remove: () => void;
	beforeAll(() => {
		remove = applySheet(new URL("./ChipGroup.svelte", import.meta.url));
	});
	afterAll(() => remove());

	// happy-dom lays nothing out, so the track is read as written: a third of the list (three columns at normal text),
	// with a floor in `em` that takes over, and drops a column, when the text is large.
	it("are three, and fewer once a third of the list is narrower than a word needs", () => {
		view.setViewport({ width: 390 });
		const { container } = render(ChipGroup, {
			label: "What you do",
			items: [{ value: "drawing", label: "Drawing" }],
		});
		const list = container.querySelector(".ca-chip-group__list")!;
		const columns = getComputedStyle(list).gridTemplateColumns;
		view.setViewport({ width: 1280 });
		expect(columns).toContain("auto-fill");
		expect(columns).toContain("max(5.5em, (100% - 2 * ");
		expect(columns).toContain(") / 3)");
	});
});
