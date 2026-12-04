import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { auditLayout } from "./layout-audit.js";

// #1347: the screen type is declared and checked. A composed screen (home, wizard step, login) fits the
// viewport; a collection screen keeps its frame and scrolls only inside; a reading page may scroll but no
// figure is cut by the fold of the first screen; a page of sections gets one screen per section.
const host = document.createElement("main");
afterEach(async () => {
	host.remove();
	window.scrollTo(0, 0);
	await page.viewport(1280, 720);
});
const mount = (html: string) => {
	host.innerHTML = html;
	host.style.cssText = "display:block;margin:0;padding:0 16px";
	document.body.style.margin = "0";
	document.body.append(host);
};
const has = (out: string[], start: string) => out.some((m) => m.startsWith(start));

describe("auditLayout screen types (#1347)", () => {
	it("composed: a screen that fits passes; one that scrolls is named with the overflow", async () => {
		await page.viewport(360, 640);
		mount(`<h1>Home</h1><div style="height:500px">Queue</div>`);
		expect(auditLayout({ screen: "composed" })).toEqual([]);
		mount(
			`<h1 style="margin:0;height:40px">Home</h1><div style="height:560px">Queue</div><p style="margin:0;height:120px">Fleet</p>`
		);
		const out = auditLayout({ screen: "composed" });
		expect(has(out, "screen does not fit: the page scrolls"), out.join("\n")).toBe(true);
		// The element cut by the fold is named.
		expect(has(out, "cut at the fold p«Fleet»"), out.join("\n")).toBe(true);
	});

	it("composed: a content region that scrolls inside does not fit either", async () => {
		await page.viewport(390, 844);
		mount(
			`<h1>Home</h1><div style="height:600px;overflow:auto" data-scroll><div style="height:1400px">Long</div></div>`
		);
		const out = auditLayout({ screen: "composed" });
		expect(has(out, "screen does not fit: div scrolls"), out.join("\n")).toBe(true);
	});

	it("collection: the list may scroll inside its region, the page may not", async () => {
		await page.viewport(1280, 720);
		mount(
			`<h1>Users</h1><div style="height:400px;overflow:auto"><div style="height:3000px">Rows</div></div>`
		);
		expect(auditLayout({ screen: "collection" })).toEqual([]);
		mount(`<h1>Users</h1><div style="height:3000px">Rows</div>`);
		expect(
			has(auditLayout({ screen: "collection" }), "screen does not fit: the page scrolls")
		).toBe(true);
	});

	it("reading: long text scrolls freely, a figure cut by the first fold does not", async () => {
		await page.viewport(1280, 720);
		mount(`<h1>Guide</h1><p style="height:1600px">Text</p>`);
		expect(auditLayout({ screen: "reading" })).toEqual([]);
		mount(
			`<h1>Guide</h1><p style="height:560px">Intro</p><figure style="height:300px;margin:0" aria-label="Flow">diagram</figure>`
		);
		const out = auditLayout({ screen: "reading" });
		expect(has(out, "cut at the fold figure"), out.join("\n")).toBe(true);
	});

	it("any type: a figure taller than the screen is a defect", async () => {
		await page.viewport(390, 844);
		mount(`<h1>Guide</h1><figure style="height:900px;margin:0">diagram</figure>`);
		expect(has(auditLayout({ screen: "reading" }), "figure taller than the screen")).toBe(true);
	});

	it("sections: every section fits one screen", async () => {
		await page.viewport(1366, 768);
		mount(
			`<section style="height:700px"><h2>One</h2></section><section style="height:900px"><h2>Two</h2></section>`
		);
		const out = auditLayout({ screen: "sections" });
		expect(out.filter((m) => m.startsWith("section taller than the screen"))).toHaveLength(1);
		expect(out.join("\n")).toContain("Two");
	});

	it("no screen type: none of these checks run", async () => {
		await page.viewport(360, 640);
		mount(`<h1>Home</h1><div style="height:2000px">Queue</div>`);
		expect(auditLayout()).toEqual([]);
	});
});
