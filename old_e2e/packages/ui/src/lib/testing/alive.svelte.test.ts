import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import { settled } from "../../../tests/settled";
import { auditAlive } from "./alive.js";
import { auditLayout } from "./layout-audit.js";
import SparseDashboard from "./SparseDashboard.test.svelte";

// #1003: one call for "alive UI": the DOM-measurable rules (R1, R4, R5, R7, R8, R9, R14 through the
// detectors) plus R2 (no empty area over a third of the first desktop screen) and R10 (a page of at
// most 2.5 screens).
const BASE = `<style>*{box-sizing:border-box}body{margin:0;font:16px/1.4 system-ui,sans-serif}main{padding:16px}h1{margin:0 0 12px;font-size:22px}p{margin:0 0 12px}</style>`;
const mount = (html: string) => {
	document.body.innerHTML = BASE + html;
};
const card = "border:1px solid #ccc;padding:16px;background:#f7f7f7";
const tiles = (n: number) =>
	Array.from(
		{ length: n },
		(_, i) =>
			`<div style="${card};height:200px"><p>Queue ${i + 1}</p><p>12 waiting, 3 late</p><svg width="100%" height="80" role="img" aria-label="Trend"></svg></div>`
	).join("");
const of = (out: { detector: string; message: string }[], d: string) =>
	out.filter((f) => f.detector === d);
afterEach(async () => {
	document.body.innerHTML = "";
	window.scrollTo(0, 0);
	await page.viewport(1280, 720);
});

describe("auditAlive (#1003)", () => {
	it("R2: one block in a corner of a desktop screen leaves a dead area", async () => {
		await page.viewport(1440, 900);
		mount(`<main><h1>Home</h1><div style="${card};width:320px"><p>Nothing yet</p></div></main>`);
		const out = await auditAlive(window);
		expect(of(out, "dead-area")).toHaveLength(1);
		expect(of(out, "dead-area")[0].message).toMatch(/\d+% of the first screen/);
	});

	it("R2: a filled grid passes", async () => {
		await page.viewport(1440, 900);
		mount(
			`<main><h1>Home</h1><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:16px">${tiles(16)}</div></main>`
		);
		expect(of(await auditAlive(window), "dead-area")).toEqual([]);
	});

	it("R2: text counts as content", async () => {
		await page.viewport(1440, 900);
		const col = Array.from(
			{ length: 40 },
			(_, i) =>
				`<p style="margin:0 0 4px">Order ${i + 1} from Ana Lima, shipped to Recife with two items</p>`
		).join("");
		mount(
			`<main><h1>Orders</h1><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:16px"><div>${col}</div><div>${col}</div><div>${col}</div></div></main>`
		);
		expect(of(await auditAlive(window), "dead-area")).toEqual([]);
	});

	it("R2 is a desktop rule: a phone is not checked", async () => {
		await page.viewport(390, 844);
		mount(`<main><h1>Home</h1><div style="${card};width:200px"><p>Nothing yet</p></div></main>`);
		expect(of(await auditAlive(window), "dead-area")).toEqual([]);
	});

	it("R10: a page over 2.5 screens is flagged, 2 screens is not", async () => {
		await page.viewport(1440, 900);
		mount(
			`<main><h1>Contacts</h1><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:16px">${tiles(48)}</div></main>`
		);
		const long = of(await auditAlive(window), "long-page");
		expect(long).toHaveLength(1);
		expect(long[0].message).toMatch(/screens/);
		mount(
			`<main><h1>Contacts</h1><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:16px">${tiles(28)}</div></main>`
		);
		expect(of(await auditAlive(window), "long-page")).toEqual([]);
	});

	it("runs the alive detectors too", async () => {
		await page.viewport(1280, 800);
		mount(
			`<main><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:16px">${["1,284|Open", "940|Resolved", "37|Waiting"].map((t) => `<div style="${card}"><div style="font-size:32px;font-variant-numeric:tabular-nums">${t.split("|")[0]}</div><div>${t.split("|")[1]}</div></div>`).join("")}</div></main>`
		);
		expect(of(await auditAlive(window), "lonely-kpi").length).toBeGreaterThan(0);
	});
});

// #1003 acceptance: a dashboard made only of the kit, with sparse data and no app CSS beyond the recipe's
// grid, passes `auditAlive` at 360, 1280 and 1920. The page is the docs recipe "Dashboard with little data".
describe("auditAlive: sparse dashboard recipe", () => {
	afterEach(async () => {
		await page.viewport(1280, 720);
	});
	for (const [w, h] of [
		[360, 740],
		[1280, 800],
		[1920, 1080],
	] as const)
		it(`passes at ${w}px`, async () => {
			await page.viewport(w, h);
			const screen = await render(SparseDashboard, {});
			await settled();
			const out = await auditAlive(window);
			expect(out, out.map((f) => `${f.detector}: ${f.message}`).join("\n")).toEqual([]);
			// Touch targets are the global coarse-pointer rule (not emulated here): the layout part only.
			const lay = auditLayout();
			expect(lay, lay.join("\n")).toEqual([]);
			expect(await checkA11y(screen.container)).toHaveNoViolations();
			screen.unmount();
		});
});
