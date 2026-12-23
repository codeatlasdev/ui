import { afterAll, afterEach, beforeAll, describe, expect, it } from "bun:test";
import { detectCraft } from "./craft.ts";

// happy-dom lays nothing out: a text wraps every `data-cols` characters of the nearest element that has it, 20px a line.
const real = Range.prototype.getClientRects;
const realBox = Element.prototype.getBoundingClientRect;
beforeAll(() => {
	Range.prototype.getClientRects = function (this: Range) {
		const el = this.startContainer.parentElement as Element;
		const cols = Number(el.closest("[data-cols]")?.getAttribute("data-cols") ?? 80);
		const end = this.endContainer.nodeType === 3 ? this.endOffset : (el.textContent?.length ?? 0);
		const start = this.startContainer.nodeType === 3 ? this.startOffset : 0;
		const rects: DOMRect[] = [];
		for (let line = Math.floor(start / cols); line <= Math.floor((end - 1) / cols); line++)
			rects.push(new DOMRect(0, line * 20, 10, 20));
		return rects as unknown as DOMRectList;
	};
	Element.prototype.getBoundingClientRect = () => new DOMRect(0, 0, 30, 40);
});
afterEach(() => document.body.replaceChildren());
afterAll(() => {
	Range.prototype.getClientRects = real;
	Element.prototype.getBoundingClientRect = realBox;
});

const run = async (html: string) => {
	document.body.innerHTML = html;
	return (await detectCraft(window, { only: ["mid-word-break"] })).map((f) => f.message);
};

describe("mid-word-break", () => {
	it("reports a word cut in two (#2241) and a number cut between its digits (#2246)", async () => {
		expect(await run(`<span data-cols="4">Ativo</span>`)).toEqual([
			'"Ativo" is broken across lines without a hyphen in a 30px box',
		]);
		expect(await run(`<span data-cols="9">US$ 0,0179</span>`)).toHaveLength(1);
		expect(await run(`<span data-cols="6">(Negociações)</span>`)).toHaveLength(1);
	});

	it("accepts a label that wraps between its words or at its own hyphen", async () => {
		expect(await run(`<span data-cols="6">Ativo agora mesmo</span>`)).toEqual([]);
		expect(await run(`<span data-cols="5">auto-save</span>`)).toEqual([]);
	});

	it("accepts what has to break: an address, a token, a very long word, a script with no spaces", async () => {
		expect(await run(`<p data-cols="10">maria.souza@example.com.br</p>`)).toEqual([]);
		expect(await run(`<p data-cols="4">See https://example.com/orders/new</p>`)).toEqual([]);
		expect(await run(`<p data-cols="10">tok_9f8e7d6c5b4a39281706</p>`)).toEqual([]);
		expect(await run(`<p data-cols="10">Donaudampfschifffahrtsgesellschaft</p>`)).toEqual([]);
		expect(await run(`<p data-cols="4">東京都渋谷区神南</p>`)).toEqual([]);
	});

	it("leaves code alone (#2608)", async () => {
		expect(await run(`<p>Run <code data-cols="4">validate</code></p>`)).toEqual([]);
		expect(await run(`<pre data-cols="4"><span>validate</span></pre>`)).toEqual([]);
	});

	it("leaves alone what the browser hyphenates and what only a screen reader gets", async () => {
		expect(await run(`<p style="hyphens:auto" data-cols="4">Negociações</p>`)).toEqual([]);
		expect(
			await run(`<span style="clip-path:inset(50%)"><span data-cols="1">Humano</span></span>`)
		).toEqual([]);
	});
});
