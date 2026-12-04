import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { settled } from "../../../../tests/settled";
import { detect } from "../detectors.js";
import { detectPage } from "./page.js";
import SettingsStrip from "./SettingsStrip.test.svelte";

// #1642: the tablist of AppSettings is a horizontal scroll strip below 900 px (overflow-x auto, snap, a
// trailing fade). The tabs past the edge are reached by scrolling, so measuring them against the viewport is
// a false positive of the detectors, not a defect of the strip. What is still a defect: an overflow no one can
// scroll (overflow hidden or clip, or none at all), and a strip whose own edge hugs the screen.
afterEach(async () => {
	document.body.innerHTML = "";
	await page.viewport(414, 896);
});

const GUTTER = { only: ["gutter", "label-measure"] };
const where = (f: { detector: string; message: string }) => `${f.detector}: ${f.message}`;

describe("scroll strip (#1642)", () => {
	for (const width of [360, 390]) {
		it(`gutter and label-measure at ${width}px`, async () => {
			await page.viewport(width, 844);
			const screen = await render(SettingsStrip);
			await settled();
			const nav = document.querySelector<HTMLElement>(".ca-app-settings__nav") as HTMLElement;
			// The premise: the strip scrolls, and its last tab is past the edge.
			expect(nav.scrollWidth).toBeGreaterThan(nav.clientWidth + 100);
			expect(getComputedStyle(nav).overflowX).toBe("auto");
			expect((await detect(window, GUTTER)).map(where)).toEqual([]);
			screen.unmount();
		});

		it(`page detectors at ${width}px`, async () => {
			await page.viewport(width, 844);
			const screen = await render(SettingsStrip);
			await settled();
			const found = await detectPage(window, {
				only: ["text-zoom", "text-spacing", "focus-obscured"],
			});
			expect(found.filter((f) => f.selector?.includes("ca-app-settings")).map(where)).toEqual([]);
			screen.unmount();
		});
	}

	it("scrolled to its end", async () => {
		await page.viewport(390, 844);
		const screen = await render(SettingsStrip);
		await settled();
		const nav = document.querySelector<HTMLElement>(".ca-app-settings__nav") as HTMLElement;
		nav.scrollLeft = nav.scrollWidth;
		await settled();
		expect((await detect(window, GUTTER)).map(where)).toEqual([]);
		screen.unmount();
	});

	for (const overflow of ["hidden", "clip"]) {
		it(`mutation: overflow-x ${overflow}`, async () => {
			await page.viewport(390, 844);
			const screen = await render(SettingsStrip, { overflow });
			await settled();
			const found = await detect(window, GUTTER);
			expect(new Set(found.map((f) => f.detector))).toEqual(new Set(["gutter", "label-measure"]));
			screen.unmount();
		});
	}
});

const BASE = `<style>*{box-sizing:border-box}body{margin:0;font:16px/1.4 system-ui,sans-serif}</style>`;
const strip = (style: string) =>
	`${BASE}<main><div style="display:flex;gap:8px;white-space:nowrap;${style}">${[
		"Configurações gerais",
		"Membros da equipe",
		"Plano e cobrança",
		"Integrações e webhooks",
		"Excluir conta",
	]
		.map(
			(t) =>
				`<button type="button" style="flex:none;width:150px;padding:8px 6px;text-align:left">${t}</button>`
		)
		.join("")}</div></main>`;
const mount = (html: string) => {
	document.body.innerHTML = html;
};
const edges = (found: { detector: string; message: string }[]) =>
	found.filter((f) => f.detector === "gutter").map((f) => f.message.replace(/^-?[\d.]+px /, ""));

describe("strip limits (#1642)", () => {
	it("a full-bleed strip with its own padding is clean", async () => {
		await page.viewport(390, 844);
		mount(strip("overflow-x:auto;padding:0 16px"));
		expect(edges(await detect(window, GUTTER))).toEqual([]);
	});

	it("an inset strip keeps the gutter at its own edge", async () => {
		await page.viewport(390, 844);
		mount(strip("overflow-x:auto;margin:0 4px"));
		expect(
			(await detect(window, GUTTER)).some((f) => /^4\.0px from the right edge/.test(f.message))
		).toBe(true);
	});

	it("a strip without padding is reported at its start", async () => {
		await page.viewport(390, 844);
		mount(strip("overflow-x:auto"));
		expect(
			(await detect(window, GUTTER)).some((f) => /^8\.0px from the left edge/.test(f.message))
		).toBe(true);
	});

	for (const overflow of ["visible", "hidden", "clip"]) {
		it(`overflow-x ${overflow} is reported`, async () => {
			await page.viewport(390, 844);
			mount(strip(`overflow-x:${overflow};padding:0 16px`));
			const found = await detect(window, GUTTER);
			expect(
				found.some((f) => f.detector === "gutter" && /from the right edge/.test(f.message))
			).toBe(true);
			expect(found.some((f) => f.detector === "gutter" && f.message.startsWith("-"))).toBe(true);
		});
	}

	it("focus-obscured judges what the strip shows", async () => {
		await page.viewport(390, 844);
		// A fixed bar over the strip's box only; the tab is wider than the strip and runs under the screen edge.
		mount(
			`${BASE}<div style="position:fixed;top:0;left:16px;width:200px;height:80px;background:#fff"></div><main style="padding:8px 174px 8px 16px"><div style="overflow-x:auto"><button type="button" style="width:600px;height:40px">Configurações gerais</button></div></main>`
		);
		const found = await detectPage(window, { only: ["focus-obscured"] });
		expect(found.map((f) => f.rule)).toEqual(["focus-obscured"]);
		// The same tab with the strip not scrollable has the screen to itself beside the bar: not covered.
		mount(
			`${BASE}<div style="position:fixed;top:0;left:16px;width:200px;height:80px;background:#fff"></div><main style="padding:8px 174px 8px 16px"><div><button type="button" style="width:600px;height:40px">Configurações gerais</button></div></main>`
		);
		expect(await detectPage(window, { only: ["focus-obscured"] })).toEqual([]);
	});
});
