import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { applySheet } from "../../../../tests/_helpers/dom-layer/sheet.ts";
import Harness from "./PageAside.test.svelte";

// #1831: the companion aside of PageShell, AppForm, AppSettings and PageFrame. happy-dom has no container
// queries, so every layout here is the stacked one (the narrow column); side by side is checked by hand.
const cleanups: (() => void)[] = [];
beforeAll(() => {
	for (const sheet of [
		"../../styles/tokens.css",
		"./page-shell.css",
		"../AppForm/app-form.css",
		"../AppSettings/app-settings.css",
		"../aside-split.css",
	])
		cleanups.push(applySheet(new URL(sheet, import.meta.url)));
});
afterAll(() => {
	for (const c of cleanups) c();
});

const pages = ["shell", "form", "settings", "frame"] as const;
const asideOf = (root: HTMLElement) => root.querySelector("aside") as HTMLElement;

describe("page aside (#1831)", () => {
	it("PageShell header: spans the page above the content and the aside", async () => {
		const { container } = render(Harness, { page: "shell", header: true });
		const own = container.querySelector("[data-testid='own-header']") as HTMLElement;
		const split = container.querySelector(".ca-page-shell__layout") as HTMLElement;
		expect(split.contains(own)).toBe(false);
		expect(own.compareDocumentPosition(split) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(split.contains(asideOf(container))).toBe(true);
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	for (const page of pages) {
		it(`${page}: stacked, the aside waits for the content`, async () => {
			const waiting = render(Harness, { page, contentReady: false });
			expect(getComputedStyle(asideOf(waiting.container)).display).toBe("none");
			expect(await checkA11y(waiting.container)).toHaveNoViolations();
			waiting.unmount();
			const ready = render(Harness, { page, contentReady: true });
			expect(getComputedStyle(asideOf(ready.container)).display).not.toBe("none");
		});
	}
});
