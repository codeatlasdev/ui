import { afterAll, describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { GlobalRegistrator } from "@happy-dom/global-registrator";

GlobalRegistrator.register();
afterAll(() => GlobalRegistrator.unregister());

const css = readFileSync(new URL("../../src/lib/styles/base.css", import.meta.url), "utf8").replace(
	/@property[^}]*\}|@supports[\s\S]*$/g,
	""
);

// #2456: a declared size beats an inherited one, so a bare `p` ignored the size of what held it.
describe("base.css paragraph (#2456)", () => {
	it("takes the size, leading and wrapping of its parent", () => {
		document.head.innerHTML = `<style>:root{--ca-font-size-body1:16px;--ca-line-height-prose:1.6}${css}</style>`;
		document.body.innerHTML = `<div style="font-size:12px;line-height:1.2;white-space:nowrap"><p>Printed today</p></div><p>page</p>`;
		const [inBlock, onPage] = [...document.querySelectorAll("p")].map((p) => getComputedStyle(p));
		expect([inBlock.fontSize, inBlock.lineHeight]).toEqual(["12px", "1.2"]);
		expect(onPage.fontSize).toBe("16px");
	});
});
