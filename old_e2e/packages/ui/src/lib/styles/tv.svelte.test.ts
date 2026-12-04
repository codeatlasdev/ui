import "./tv.css";
import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { checkA11y } from "../../../tests/a11y";

// #1151: data-ca-scale="tv" is the 10-foot scale: bigger text with a floor, 5% safe margin on every side.
const root = document.documentElement;
afterEach(async () => {
	root.removeAttribute("data-ca-scale");
	document.body.innerHTML = "";
	await page.viewport(1280, 720);
});
/** The test page ships an unlayered `html { margin: 0; padding: 0 }`, which beats every layer: an app has none. */
function dropHarnessReset() {
	for (const sheet of document.styleSheets) {
		let rules: CSSRuleList;
		try {
			rules = sheet.cssRules;
		} catch {
			continue;
		}
		for (let i = rules.length - 1; i >= 0; i--) {
			const r = rules[i];
			if (r instanceof CSSStyleRule && r.selectorText === "html" && r.style.padding === "0px")
				sheet.deleteRule(i);
		}
	}
}
const px = (v: string) => Number.parseFloat(v);
const SIZES = [
	"--ca-font-size-body1",
	"--ca-font-size-body2",
	"--ca-font-size-caption",
	"--ca-font-size-label",
	"--ca-font-size-button",
	"--ca-font-size-micro",
	"--ca-font-size-nano",
];
function fontOf(token: string): number {
	const el = document.createElement("span");
	el.style.fontSize = `var(${token})`;
	document.body.append(el);
	return px(getComputedStyle(el).fontSize);
}

describe("data-ca-scale=tv (#1151)", () => {
	it("leaves the page alone without the attribute", () => {
		expect(getComputedStyle(root).paddingLeft).toBe("0px");
		expect(fontOf("--ca-font-size-nano")).toBeLessThan(12);
	});

	it("keeps every text size at or above the TV floor", () => {
		root.dataset.caScale = "tv";
		for (const t of SIZES) expect(fontOf(t), t).toBeGreaterThanOrEqual(18);
		expect(fontOf("--ca-font-size-body1")).toBeGreaterThanOrEqual(22);
	});

	it("reserves 5% of the viewport on each side", async () => {
		await page.viewport(1920, 1080);
		dropHarnessReset();
		root.dataset.caScale = "tv";
		const cs = getComputedStyle(root);
		expect(px(cs.paddingLeft)).toBeCloseTo(96, 0);
		expect(px(cs.paddingRight)).toBeCloseTo(96, 0);
		expect(px(cs.paddingTop)).toBeCloseTo(54, 0);
		expect(px(cs.paddingBottom)).toBeCloseTo(54, 0);
	});

	it("tells fixed chrome the same margin through the safe-area tokens", async () => {
		await page.viewport(1920, 1080);
		root.dataset.caScale = "tv";
		const probe = document.createElement("div");
		probe.style.cssText =
			"padding: var(--ca-safe-top) var(--ca-safe-right) var(--ca-safe-bottom) var(--ca-safe-left)";
		document.body.append(probe);
		const cs = getComputedStyle(probe);
		expect([px(cs.paddingTop), px(cs.paddingLeft)]).toEqual([54, 96]);
	});

	it("has no a11y violations", async () => {
		root.dataset.caScale = "tv";
		document.body.innerHTML = `<main><h1>Orders</h1><button>Open</button></main>`;
		expect(await checkA11y(document.body)).toHaveNoViolations();
	});
});
