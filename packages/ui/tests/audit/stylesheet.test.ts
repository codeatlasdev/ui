import { afterAll, afterEach, describe, expect, it } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";

GlobalRegistrator.register();
afterAll(() => GlobalRegistrator.unregister());

const { stylesheetInPage } = await import("../../src/lib/testing/detectors/stylesheet.ts");

afterEach(() => {
	document.head.replaceChildren();
	document.body.replaceChildren();
});

const button = '<button class="ca-button svelte-x1">Save</button>';

describe("global-stylesheet", () => {
	it("reports library components without the sheet, once, with the import", () => {
		document.body.innerHTML = button + button;
		const found = stylesheetInPage();
		expect(found).toHaveLength(1);
		expect(found[0].message).toContain("@codeatlasdev/ui/styles/global.css");
	});

	it("accepts the same page with the tokens, and a page without the library", () => {
		document.head.innerHTML = "<style>:root { --ca-z-modal: 1300 }</style>";
		document.body.innerHTML = button;
		expect(stylesheetInPage()).toEqual([]);
		document.head.replaceChildren();
		document.body.innerHTML = '<button class="btn pizza-card">Save</button>';
		expect(stylesheetInPage()).toEqual([]);
	});
});
