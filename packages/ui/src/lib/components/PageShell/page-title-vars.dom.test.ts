import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { applySheet } from "../../../../tests/_helpers/dom-layer/sheet.ts";
import PageShell from "./PageShell.svelte";

const cleanups: (() => void)[] = [];
beforeAll(() => {
	for (const sheet of ["./page-shell.css", "../page-title.css"])
		cleanups.push(applySheet(new URL(sheet, import.meta.url)));
});
afterAll(() => {
	for (const c of cleanups) c();
});

describe("PageShell title variables and mobileTitle (#2427)", () => {
	const title = (props: Record<string, unknown>) =>
		render(PageShell, { title: "Orders", ...props }).container.querySelector("h1")!;

	it('keeps the title on the page with mobileTitle="visible"', () => {
		expect(title({}).classList.contains("ca-sr-only--shell")).toBe(true);
		expect(title({ mobileTitle: "visible" }).classList.contains("ca-sr-only--shell")).toBe(false);
	});

	it("takes the title size from --ca-page-title-size", () => {
		const h1 = title({ style: "--ca-page-title-size: 31px" });
		expect(getComputedStyle(h1).fontSize).toBe("31px");
	});
});
