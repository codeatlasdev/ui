import { describe, expect, test } from "bun:test";
import { contentBlocks, blockText } from "../../src/lib/content/blocks.js";
import { diffBlocks } from "../../src/lib/content/diff.js";
import { renderBlocksToPdf } from "../../src/lib/content/pdf.js";
import { parseChat } from "../../src/lib/editor/chat-markup.js";
import { writeLine } from "../../src/lib/editor/rich-write.js";
import { content } from "../../src/lib/i18n/groups/content.js";
import { parseVtt } from "../../src/lib/media/vtt.js";
import { encodeQr, QrError } from "../../src/lib/qr/encode.js";
import { pdfWords } from "./pdf-text.js";

// Text and lists written by someone else must not keep a function busy: each size here took seconds.
const within = <T>(ms: number, run: () => T): T => {
	const from = performance.now();
	const out = run();
	expect(performance.now() - from).toBeLessThan(ms);
	return out;
};

/** A table that never ended must fail here, not hang the suite. */
function pdfInChild(table: object): string {
	const pdf = Bun.resolveSync("../../src/lib/content/pdf.ts", import.meta.dir);
	const script = `import { renderBlocksToPdf } from ${JSON.stringify(pdf)};
process.stdout.write(renderBlocksToPdf([{ id: "t", type: "table", ...${JSON.stringify(table)} }]));`;
	const run = Bun.spawnSync([process.execPath, "-e", script], { timeout: 3000 });
	expect(run.exitCode).toBe(0);
	return run.stdout.toString("latin1");
}

const words = (pdf: string) => pdfWords(new Uint8Array(Buffer.from(pdf, "latin1")));

describe("renderBlocksToPdf stays bounded", () => {
	test("a column narrower than one glyph still ends", () => {
		pdfInChild({ header: Array(27).fill("W"), rows: [] });
		pdfInChild({ header: ["a"], rows: [Array(61).fill("W")] });
	});

	test("past 25 columns the table is cut, and says so", () => {
		const header = Array.from({ length: 40 }, (_, i) => `h${i}`);
		const text = words(pdfInChild({ header, rows: [] })).join("");
		expect(text).toContain("h24");
		expect(text).not.toContain("h25");
		expect(words(pdfInChild({ header, rows: [] })).join(" ")).toContain("25 of 40 columns");
	});

	test("500 columns and 500 empty rows are a small file", () => {
		const out = pdfInChild({ header: Array(500).fill("h"), rows: Array(500).fill([]) });
		expect(out.length).toBeLessThan(500_000);
	});

	test("a long word is cut in one pass", () => {
		const text = "a".repeat(20_000);
		const pdf = within(1000, () =>
			renderBlocksToPdf([{ id: "p", type: "paragraph", text: "a".repeat(4000) }])
		);
		expect(pdfWords(pdf).join("")).toBe(text.slice(0, 4000));
	});
});

describe("names from Object.prototype are not names", () => {
	test("a block of type constructor is unknown, not a crash", () => {
		const doc = [{ id: "a", type: "constructor" }];
		expect(contentBlocks.validate(doc).map((i) => i.code)).toEqual(["unknown-type"]);
		expect(blockText(doc[0], contentBlocks)).toEqual([]);
		expect(pdfWords(renderBlocksToPdf(doc))).toEqual([]);
	});

	test("a callout tone or locale called constructor has no label", () => {
		const callout = { id: "c", type: "callout", tone: "constructor", text: "oi" };
		expect(blockText(callout, contentBlocks, { callout: content.en.callout })).toEqual(["oi"]);
		expect(pdfWords(renderBlocksToPdf([callout], { locale: "constructor" }))).toEqual(["oi"]);
	});
});

describe("other texts stay bounded", () => {
	test("chat markup: openers that never close", () => {
		const src = " *a".repeat(30_000);
		const out = within(1000, () => parseChat(src));
		expect(out).toEqual([{ t: "text", v: src }]);
	});

	test("writing a mark around many spaces", () => {
		const v = `a${" ".repeat(60_000)}b`;
		const out = within(1000, () => writeLine([{ t: "text", v, bold: true }], "markdown"));
		expect(out).toBe(`**${v}**`);
	});

	test("qr refuses a text too long before encoding it", () => {
		const text = "a".repeat(3_000_000);
		within(200, () => expect(() => encodeQr(text)).toThrow(QrError));
	});

	test("vtt: a cue of openers", () => {
		const body = "<".repeat(200_000);
		const cues = within(1000, () => parseVtt(`WEBVTT\n\n00:00.000 --> 00:01.000\n${body}`));
		expect(cues[0]?.text).toBe(body);
	});

	test("diff of two large documents is still a correct diff", () => {
		const doc = (ids: string[]) => ids.map((id) => ({ id, type: "paragraph", text: id }));
		const ids = (p: string) => Array.from({ length: 20_000 }, (_, i) => p + i);
		const before = doc(["first", ...ids("a"), "kept", "last"]);
		const after = doc(["first", "kept", ...ids("b"), "last"]);
		const out = within(1000, () => diffBlocks(before, after));
		const of = (...s: string[]) => out.filter((e) => s.includes(e.status)).map((e) => e.block.id);
		expect(of("same")).toEqual(["first", "kept", "last"]);
		expect(of("removed")).toEqual(ids("a"));
		expect(of("added")).toEqual(ids("b"));
	});
});
