import { afterEach, describe, expect, it, mock, spyOn } from "bun:test";
import { render, until } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Harness from "./LargeTitle.test.svelte";

afterEach(() => {
	mock.restore();
	document.documentElement.scrollTop = 0;
});

// happy-dom lays nothing out: the page's <h1> ends 120 px below the top of the document, the document is the
// scroller, and its box starts `scrollTop` above the viewport, as in a browser.
function layout() {
	const doc = document.documentElement;
	spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
		this: HTMLElement
	) {
		const y = doc.scrollTop;
		if (this === doc) return new DOMRect(0, -y, 390, 3000);
		if (this.tagName === "H1") return new DOMRect(0, 80 - y, 390, 40);
		return new DOMRect(0, 0, 390, 48);
	});
}

describe("LargeTitleHeader with scroll=document (#1818)", () => {
	it("takes the title once the page's h1 has scrolled past", async () => {
		layout();
		const { container } = render(Harness, { scroll: "document" });
		const bar = await until(() => container.querySelector<HTMLElement>(".ca-large-title"));
		await until(() => bar.dataset.title === "hidden" || null);
		document.documentElement.scrollTop = 60;
		document.dispatchEvent(new Event("scroll"));
		expect(
			await until(() => bar.style.getPropertyValue("--ca-title-progress") === "0.5" || null)
		).toBe(true);
		document.documentElement.scrollTop = 200;
		document.dispatchEvent(new Event("scroll"));
		expect(await until(() => bar.dataset.title === "shown" || null)).toBe(true);
	});
});
