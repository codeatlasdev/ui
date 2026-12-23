import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { applySheet } from "../../../../tests/_helpers/dom-layer/sheet.ts";
import PageShell from "./PageShell.svelte";

const Icon = () => {};

const cleanups: (() => void)[] = [];
beforeAll(() => {
	for (const sheet of ["./page-shell.css", "../page-title.css"])
		cleanups.push(applySheet(new URL(sheet, import.meta.url)));
});
afterAll(() => {
	for (const c of cleanups) c();
});

describe("PageShell title variables and mobileHeading (#2427)", () => {
	const title = (props: Record<string, unknown>) =>
		render(PageShell, { title: "Orders", ...props }).container.querySelector("h1")!;

	it('keeps the title on the page with mobileHeading="visible"', () => {
		expect(title({}).classList.contains("ca-sr-only--shell")).toBe(true);
		expect(title({ mobileHeading: "visible" }).classList.contains("ca-sr-only--shell")).toBe(false);
	});

	it("shows the icon tile with the title it keeps", () => {
		const tile = render(PageShell, {
			title: "Orders",
			icon: Icon as never,
			mobileHeading: "visible",
		}).container.querySelector(".ca-page-shell__icon")!;
		expect(tile.classList.contains("ca-sr-only--shell")).toBe(false);
	});

	it("takes the compact title size from --ca-page-title-size too", () => {
		const h1 = title({ density: "compact", style: "--ca-page-title-size: 31px" });
		expect(getComputedStyle(h1).fontSize).toBe("31px");
	});

	it("takes the title size from --ca-page-title-size", () => {
		const h1 = title({ style: "--ca-page-title-size: 31px" });
		expect(getComputedStyle(h1).fontSize).toBe("31px");
	});
});
