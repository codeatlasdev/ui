import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { fitActions } from "./fit-actions.ts";

/** A footer 0 px wide, as in a dialog that is mounted and not open yet, with two actions of `each` px. */
function footer(each: number) {
	const size = { width: 0 };
	const bar = document.createElement("div");
	Object.assign(bar.style, { display: "flex", columnGap: "8px", padding: "0px" });
	Object.defineProperty(bar, "clientWidth", { get: () => size.width });
	for (const label of ["Cancel", "Delete"]) {
		const button = document.createElement("button");
		button.textContent = label;
		button.getBoundingClientRect = () => new DOMRect(0, 0, size.width && each, 44);
		bar.append(button);
	}
	document.body.append(bar);
	return { bar, size };
}

describe("fitActions while the dialog opens (#2732)", () => {
	const Observer = globalThis.ResizeObserver;
	let resized = () => {};
	beforeEach(() => {
		globalThis.ResizeObserver = class {
			constructor(cb: () => void) {
				resized = cb;
			}
			observe() {}
			unobserve() {}
			disconnect() {}
		} as never;
	});
	afterEach(() => {
		globalThis.ResizeObserver = Observer;
		document.body.replaceChildren();
	});

	it("does not judge a footer that has no width", () => {
		const { bar } = footer(100);
		const stop = fitActions(bar);
		expect(bar.hasAttribute("data-stacked")).toBe(false);
		stop();
	});

	it("has the final layout before the observer runs, when the actions do not fit", async () => {
		const { bar, size } = footer(200);
		const stop = fitActions(bar);
		size.width = 356;
		await Promise.resolve();
		expect(bar.hasAttribute("data-stacked")).toBe(true);
		stop();
	});

	it("keeps the layout when the dialog closes, and follows a resize", () => {
		const { bar, size } = footer(200);
		size.width = 356;
		const stop = fitActions(bar);
		size.width = 0;
		resized();
		expect(bar.hasAttribute("data-stacked")).toBe(true);
		size.width = 600;
		resized();
		expect(bar.hasAttribute("data-stacked")).toBe(false);
		stop();
	});
});
