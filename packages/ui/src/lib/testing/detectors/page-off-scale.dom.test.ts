import { afterEach, describe, expect, it, spyOn, mock } from "bun:test";
import { detectPage } from "./page.ts";

const real = window.getComputedStyle;
const styleRule = globalThis.CSSStyleRule;
afterEach(() => {
	globalThis.CSSStyleRule = styleRule;
	Reflect.deleteProperty(globalThis, "CSSLayerBlockRule");
	Reflect.deleteProperty(document, "styleSheets");
	globalThis.getComputedStyle = real;
	mock.restore();
	document.head.replaceChildren();
	document.body.replaceChildren();
});

/** happy-dom leaves `line-height` as written: a browser answers in px (a number times the font size). */
function inPixels() {
	globalThis.getComputedStyle = ((el: Element) => {
		const cs = real.call(window, el);
		return new Proxy(cs, {
			get: (t, k) => {
				const v = Reflect.get(t, k);
				if (k !== "lineHeight" || !v || v === "normal" || v.endsWith("px"))
					return typeof v === "function" ? v.bind(t) : v;
				return `${parseFloat(v) * parseFloat(t.fontSize)}px`;
			},
		});
	}) as typeof getComputedStyle;
}

async function offScale(leading: string) {
	const sheet = document.createElement("style");
	sheet.textContent = `:root { --ca-font-size-body1: 10px; --ca-line-height-body: 1.5; --ca-display-leading: 1.05; --ca-text-num-leading: 1.1; --ca-code-line-height: 20px; }
		.t { font-size: 10px; line-height: ${leading}; }`;
	document.head.append(sheet);
	document.body.innerHTML = `<main><p class="t">Title</p></main>`;
	// What the detector reads of the sheet: happy-dom lists no property of a parsed rule and has no layer rule.
	class Rule {
		constructor(
			readonly selectorText: string,
			readonly style: { getPropertyValue(p: string): string; [Symbol.iterator](): Iterator<string> }
		) {}
	}
	const rules = [...sheet.textContent.matchAll(/([^{}]+){([^}]*)}/g)].map(([, selector, body]) => {
		const set = new Map(
			body.split(";").map((d) => d.split(":").map((x) => x.trim()) as [string, string])
		);
		return new Rule(selector.trim(), {
			getPropertyValue: (p) => set.get(p) ?? "",
			[Symbol.iterator]: () => set.keys(),
		});
	});
	Object.assign(globalThis, { CSSStyleRule: Rule, CSSLayerBlockRule: class {} });
	Object.defineProperty(document, "styleSheets", {
		configurable: true,
		value: [{ cssRules: rules }],
	});
	spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 100, 20));
	inPixels();
	return (await detectPage(window, { only: ["off-scale"] })).map((f) => f.message);
}

describe("off-scale line-height and the public leading tokens (#2416)", () => {
	for (const token of ["--ca-display-leading", "--ca-text-num-leading", "--ca-code-line-height"])
		it(`passes var(${token})`, async () => {
			expect(await offScale(`var(${token})`)).toEqual([]);
		});

	it("still reports a leading no token holds", async () => {
		expect((await offScale("1.3"))[0]).toStartWith("line-height 1.30 is not a step");
	});
});
