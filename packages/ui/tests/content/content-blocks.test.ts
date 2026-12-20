import { describe, expect, test } from "bun:test";
import {
	type Block,
	blockText,
	contentBlocks,
	defineBlocks,
	inlineText,
} from "../../src/lib/content/blocks.js";
import {
	duplicateBlock,
	insertBlock,
	moveBlock,
	removeBlock,
} from "../../src/lib/content/state.js";
import { fullDoc } from "./content-fixtures.js";

// #1189: the block model every editor, renderer and PDF shares.
const TYPES = [
	"heading",
	"paragraph",
	"list",
	"checklist",
	"steps",
	"callout",
	"code",
	"image",
	"video",
	"table",
	"faq",
	"download-file",
	"product-link",
];
const labels = { callout: { info: "Info", tip: "Tip", warning: "Warning", safety: "Safety" } };
const issue = (blocks: Block[]) =>
	contentBlocks.validate(blocks).map((i) => `${i.id}:${i.path}:${i.code}`);

describe("defineBlocks (#1189)", () => {
	test("the standard set has the 13 types", () => {
		expect<string[]>([...contentBlocks.types]).toEqual(TYPES);
	});

	test("create gives an id, the type and an empty value of each field's kind", () => {
		const image = contentBlocks.create("image", "x1");
		expect(image).toEqual({ id: "x1", type: "image", src: "", alt: "", caption: "" } as never);
		const table = contentBlocks.create("table") as Block;
		expect(table.header).toEqual([]);
		expect(table.rows).toEqual([]);
		expect(typeof table.id).toBe("string");
		expect((table.id as string).length).toBeGreaterThan(3);
		expect((contentBlocks.create("heading") as Block).level).toBe("2");
		expect((contentBlocks.create("callout") as Block).tone).toBe("info");
	});

	test("a custom set is validated by its own field kinds", () => {
		const own = defineBlocks({
			quote: { fields: { text: { kind: "short", required: true, max: 5 }, by: { kind: "plain" } } },
		});
		expect(own.validate([{ id: "q", type: "quote", text: "", by: "" }]).map((i) => i.code)).toEqual(
			["required"]
		);
		expect(
			own.validate([{ id: "q", type: "quote", text: "123456", by: "" }]).map((i) => i.code)
		).toEqual(["too-long"]);
		expect(own.validate([{ id: "q", type: "quote", text: "ok", by: "" }])).toEqual([]);
	});
});

describe("validate (#1189)", () => {
	test("the full document has no problems", () => {
		expect(issue(fullDoc())).toEqual([]);
	});

	test("an image without alt text is a problem that names the block and the field", () => {
		const doc = fullDoc().map((b) => (b.type === "image" ? { ...b, alt: "  " } : b));
		expect(issue(doc)).toEqual(["b8:alt:required"]);
		expect(contentBlocks.validate(doc)[0]).toMatchObject({
			id: "b8",
			index: 7,
			type: "image",
			path: "alt",
		});
	});

	test("long text, a wrong option and a script address are problems", () => {
		const doc = fullDoc();
		doc[0] = { ...doc[0], level: "4", text: "x".repeat(301) };
		doc[1] = { ...doc[1], text: "y".repeat(4001) };
		doc[7] = { ...doc[7], src: "javascript:alert(1)" };
		expect(issue(doc)).toEqual([
			"b1:level:invalid-option",
			"b1:text:too-long",
			"b2:text:too-long",
			"b8:src:invalid-url",
		]);
	});

	test("a field inside a list is reported by its path", () => {
		const doc = fullDoc();
		doc[10] = {
			...doc[10],
			items: [
				{ question: "Q", answer: "A" },
				{ question: "", answer: "A" },
			],
		};
		expect(issue(doc)).toEqual(["b11:items.1.question:required"]);
	});

	test("an unknown type and an empty required list are problems", () => {
		expect(issue([{ id: "z", type: "banner" }])).toEqual(["z::unknown-type"]);
		const doc = fullDoc();
		doc[2] = { ...doc[2], items: [] };
		expect(issue(doc)).toEqual(["b3:items:too-few"]);
	});
});

describe("inlineText and blockText (#1189)", () => {
	test("inline markdown is reduced to the text a reader sees, and html stays text", () => {
		expect(inlineText("**bold** and _it_ `code` [link](https://a.test)")).toBe(
			"bold and it code link"
		);
		expect(inlineText("<script>alert(1)</script>")).toBe("<script>alert(1)</script>");
	});

	test("each block gives its text in reading order", () => {
		const doc = fullDoc();
		const text = (type: string) =>
			blockText(doc.find((b) => b.type === type) as Block, contentBlocks, labels);
		expect(text("heading")).toEqual(["Instalação rápida"]);
		expect(text("steps")).toEqual([
			"Abra a caixa",
			"Remova os parafusos.",
			"Conecte o cabo",
			"Encaixe até ouvir o clique.",
		]);
		expect(text("callout")).toEqual(["Safety", "Nunca trabalhe com a energia ligada."]);
		expect(text("image")).toEqual(["Painel aberto", "Figura 1: painel"]);
		expect(text("table")).toEqual(["Peça", "Qtd", "Parafuso", "4", "Cabo", "1"]);
		expect(text("faq")).toEqual([
			"Precisa de ferramenta?",
			"Só uma chave.",
			"Tem garantia?",
			"Sim, um ano.",
		]);
		expect(text("code")).toEqual(["bun add @codeatlasdev/ui\nbun run dev"]);
		expect(text("download-file")).toEqual(["Manual em PDF", "2 MB"]);
	});
});

describe("block state (#1189)", () => {
	const ids = (bs: Block[]) => bs.map((b) => b.id).join();
	const abc = (): Block[] => ["a", "b", "c"].map((id) => ({ id, type: "paragraph", text: id }));

	test("moveBlock moves one block and never mutates", () => {
		const doc = abc();
		expect(ids(moveBlock(doc, 0, 2))).toBe("b,c,a");
		expect(ids(moveBlock(doc, 2, 0))).toBe("c,a,b");
		expect(ids(doc)).toBe("a,b,c");
	});

	test("moveBlock keeps the order for a target that is out of range or the same", () => {
		expect(ids(moveBlock(abc(), 1, 1))).toBe("a,b,c");
		expect(ids(moveBlock(abc(), 0, 9))).toBe("b,c,a");
		expect(ids(moveBlock(abc(), 7, 0))).toBe("a,b,c");
	});

	test("duplicateBlock puts a deep copy with a new id right after the original", () => {
		const doc: Block[] = [
			{ id: "l", type: "list", ordered: false, items: ["x"] },
			{ id: "z", type: "paragraph", text: "z" },
		];
		const out = duplicateBlock(doc, "l", "l2");
		expect(ids(out)).toBe("l,l2,z");
		(out[1].items as string[]).push("y");
		expect(doc[0].items).toEqual(["x"]);
		expect(duplicateBlock(doc, "l")[1].id).not.toBe("l");
	});

	test("removeBlock drops one block; insertBlock adds at an index or at the end", () => {
		expect(ids(removeBlock(abc(), "b"))).toBe("a,c");
		expect(ids(removeBlock(abc(), "nope"))).toBe("a,b,c");
		const n: Block = { id: "n", type: "paragraph", text: "n" };
		expect(ids(insertBlock(abc(), n, 1))).toBe("a,n,b,c");
		expect(ids(insertBlock(abc(), n))).toBe("a,b,c,n");
	});
});
