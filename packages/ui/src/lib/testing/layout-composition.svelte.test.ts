import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { auditLayout } from "./layout-audit.js";

// #1084: whole-page composition checks, opt-in with `composition: true` (the site's default gate stays as it
// is): no empty band in the content scrolled to the end (160px phone / 240px desktop), no control left under
// a fixed bar or the unsafe area at either end of the scroll, no text or control within 12px of the edge.
const host = document.createElement("main");
afterEach(() => {
	host.remove();
	for (const n of document.querySelectorAll("[data-probe]")) n.remove();
	window.scrollTo(0, 0);
});
const mount = (html: string) => {
	host.innerHTML = html;
	host.style.cssText = "display:block;padding:0 16px";
	document.body.append(host);
};
const has = (out: string[], start: string) => out.some((m) => m.startsWith(start));

describe("auditLayout composition (#1084)", () => {
	it("off by default: the same page passes the plain audit", async () => {
		await page.viewport(390, 844);
		mount(
			`<h2>Tab</h2><p>Nothing filled in yet.</p><div style="height:490px"></div><h2>Timeline</h2>`
		);
		expect(auditLayout({ mobile: true })).toEqual([]);
	});

	it("an empty band in the content is a defect: 490px on a phone, not 120px", async () => {
		await page.viewport(390, 844);
		mount(
			`<h2>Tab</h2><p>Nothing filled in yet.</p><div style="height:490px"></div><h2>Timeline</h2><p>Created</p>`
		);
		const out = auditLayout({ mobile: true, composition: true });
		expect(has(out, "empty band 4"), out.join("\n")).toBe(true);
		mount(
			`<h2>Tab</h2><p>Nothing filled in yet.</p><div style="height:120px"></div><h2>Timeline</h2><p>Created</p>`
		);
		expect(
			auditLayout({ mobile: true, composition: true }).filter((m) => m.startsWith("empty band"))
		).toEqual([]);
	});

	it("the threshold is 240px on a desktop", async () => {
		await page.viewport(1280, 800);
		mount(`<h2>A</h2><div style="height:200px"></div><h2>B</h2>`);
		expect(auditLayout({ composition: true }).filter((m) => m.startsWith("empty band"))).toEqual(
			[]
		);
		mount(`<h2>A</h2><div style="height:300px"></div><h2>B</h2>`);
		expect(has(auditLayout({ composition: true }), "empty band")).toBe(true);
	});

	it("a control the page cannot scroll out from under a fixed bar is covered", async () => {
		await page.viewport(390, 844);
		const bar = document.createElement("div");
		bar.dataset.probe = "";
		bar.style.cssText = "position:fixed;inset-inline:0;bottom:0;height:72px;background:white";
		document.body.append(bar);
		mount(`<p style="height:1200px">Long</p><button type="button">Send</button>`);
		expect(has(auditLayout({ mobile: true, composition: true }), "covered button«Send»")).toBe(
			true
		);
		// With room to scroll it above the bar, it is reachable.
		host.style.paddingBottom = "96px";
		expect(
			auditLayout({ mobile: true, composition: true }).filter((m) => m.startsWith("covered"))
		).toEqual([]);
	});

	it("text or a control within 12px of the viewport edge is a defect", async () => {
		await page.viewport(390, 844);
		mount(`<p style="margin-inline:-12px">Text against the edge</p><p>Text inside the gutter</p>`);
		const out = auditLayout({ mobile: true, composition: true });
		expect(has(out, "at the edge p«Text against the edge»"), out.join("\n")).toBe(true);
		expect(out.some((m) => m.includes("Text inside the gutter"))).toBe(false);
	});
});
