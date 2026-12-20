import { describe, expect, test } from "bun:test";
import { type Block, blockText, contentBlocks } from "../../src/lib/content/blocks.js";
import { renderBlocksToPdf } from "../../src/lib/content/pdf.js";
import { content } from "../../src/lib/i18n/groups/content.js";
import { fullDoc } from "./content-fixtures.js";
import { pdfPages, pdfWords } from "./pdf-text.js";

// #1189: the PDF is made from the same blocks and says the same words in the same order as the page.
const words = (texts: string[]) => texts.join(" ").split(/\s+/).filter(Boolean);
const expected = (doc: Block[]) =>
	words(doc.flatMap((b) => blockText(b, contentBlocks, { callout: content.en.callout })));

describe("renderBlocksToPdf (#1189)", () => {
	test("is a PDF: header, trailer and a cross-reference table that points at itself", () => {
		const pdf = renderBlocksToPdf(fullDoc());
		const src = new TextDecoder("latin1").decode(pdf);
		expect(src.startsWith("%PDF-1.4")).toBe(true);
		expect(src.trimEnd().endsWith("%%EOF")).toBe(true);
		const at = Number(/startxref\n(\d+)\n/.exec(src)?.[1]);
		expect(src.slice(at, at + 4)).toBe("xref");
	});

	test("the 13 types come out with the same words in the same order as blockText", () => {
		const doc = fullDoc();
		expect(pdfWords(renderBlocksToPdf(doc))).toEqual(expected(doc));
	});

	test("inline html stays text, and accents survive", () => {
		const w = pdfWords(renderBlocksToPdf(fullDoc()));
		expect(w).toContain("<script>alert(1)</script>");
		expect(w).toContain("Instalação");
	});

	test("the callout label follows the locale", () => {
		const doc: Block[] = [{ id: "c", type: "callout", tone: "safety", text: "Cuidado" }];
		expect(pdfWords(renderBlocksToPdf(doc, { locale: "pt-BR" }))).toEqual(["Segurança", "Cuidado"]);
	});

	test("a long document flows onto more pages without losing a word", () => {
		const long: Block[] = Array.from({ length: 80 }, (_, i) => ({
			id: `p${i}`,
			type: "paragraph",
			text: `Parágrafo ${i} ${"palavra ".repeat(40)}`,
		}));
		const pdf = renderBlocksToPdf(long);
		expect(pdfPages(pdf)).toBeGreaterThan(2);
		expect(pdfWords(pdf)).toEqual(expected(long));
	});

	test("a block of a type the set does not know is skipped, not drawn", () => {
		expect(pdfWords(renderBlocksToPdf([{ id: "z", type: "banner", text: "x" }]))).toEqual([]);
	});
});
