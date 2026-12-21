import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { applySheet } from "../../../../tests/_helpers/dom-layer/sheet.ts";
import AppSettings from "./AppSettings.svelte";

// #1831: embedded in a page, the settings align to the host's grid: the nav items start on the
// page title's edge and the first row of content on the nav's first item, with no padding of their own.
const cleanups: (() => void)[] = [];
beforeAll(() => {
	cleanups.push(applySheet(new URL("../../styles/tokens.css", import.meta.url)));
	cleanups.push(applySheet(new URL("./app-settings.css", import.meta.url)));
});
afterAll(() => {
	for (const c of cleanups) c();
});

const tabs = [
	{ value: "general", label: "General" },
	{ value: "team", label: "Team" },
];

function paddings(embedded: boolean) {
	const { container } = render(AppSettings, { embedded, tabs, activeTab: "general" });
	const nav = getComputedStyle(container.querySelector(".ca-app-settings__nav") as HTMLElement);
	const content = getComputedStyle(
		container.querySelector(".ca-app-settings__content") as HTMLElement
	);
	return {
		navStart: nav.paddingLeft,
		navTop: nav.paddingTop,
		contentTop: content.paddingTop,
		contentEnd: content.paddingRight,
		contentBottom: content.paddingBottom,
	};
}

describe("AppSettings embedded paddings", () => {
	it("embedded: nav and content start on the host's edges", () => {
		expect(paddings(true)).toEqual({
			navStart: "0px",
			navTop: "0px",
			contentTop: "0px",
			contentEnd: "0px",
			contentBottom: "0px",
		});
	});

	it("standalone keeps its own gutters", () => {
		const p = paddings(false);
		expect([p.navStart, p.navTop, p.contentTop]).not.toContain("0px");
	});
});
