import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { applySheet } from "../../../../tests/_helpers/dom-layer/sheet.ts";
import ErrorPage from "./ErrorPage.svelte";

describe("the full error page", () => {
	let remove: () => void;
	beforeAll(() => {
		remove = applySheet(new URL("./ErrorPage.svelte", import.meta.url));
	});
	afterAll(() => remove());

	it("sets its status in figures of one width", () => {
		const { container } = render(ErrorPage, { status: 500 });
		const status = container.querySelector(".ca-error-page__status")!;
		expect(getComputedStyle(status).fontVariantNumeric).toBe("tabular-nums");
	});

	it("draws Go back as an arrow back, not as a reload", () => {
		const { container } = render(ErrorPage, { status: 404 });
		const back = [...container.querySelectorAll("button")].find((b) =>
			/back/i.test(b.textContent!)
		)!;
		expect(back.querySelector("svg")!.getAttribute("class")).toContain("lucide-arrow-left");
	});
});
