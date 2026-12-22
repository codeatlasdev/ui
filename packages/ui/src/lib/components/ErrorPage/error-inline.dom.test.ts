import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { applySheet } from "../../../../tests/_helpers/dom-layer/sheet.ts";
import ErrorPage from "./ErrorPage.svelte";
import QueryError from "./QueryError.svelte";

const titleSize = (container: HTMLElement) =>
	getComputedStyle(container.querySelector(".ca-error-page__title")!).fontSize;

describe("an error in place of a list or a card (#2311)", () => {
	let remove: () => void;
	beforeAll(() => {
		remove = applySheet(new URL("./error-inline.css", import.meta.url));
		document.documentElement.style.setProperty("--ca-font-size-h5", "21px");
	});
	afterAll(() => {
		remove();
		document.documentElement.style.removeProperty("--ca-font-size-h5");
	});

	it("takes a section's title size, not the page's, which follows the viewport", () => {
		expect(titleSize(render(QueryError, { onretry: () => {} }).container)).toBe("21px");
		expect(titleSize(render(ErrorPage, { status: 404 }).container)).not.toBe("21px");
	});
});
