import { describe, expect, test } from "bun:test";
import { parseInline } from "../../src/lib/markdown/inline.js";
import { parseBlocks, splitBlocks } from "../../src/lib/markdown/parse.js";
import { markdownHref } from "../../src/lib/markdown/safe.js";
import type { Block, Inline } from "../../src/lib/markdown/tree.js";

// #1126: Markdown becomes a tree, never HTML. These are the rules the renderer relies on.
const text = (nodes: Inline[]): string =>
	nodes
		.map((n) => (n.t === "text" || n.t === "code" ? n.v : n.t === "br" ? "\n" : text(n.c)))
		.join("");
const kinds = (nodes: Inline[]) => nodes.map((n) => n.t);
const links = (nodes: Inline[]): string[] =>
	nodes.flatMap((n) => (n.t === "link" ? [n.href, ...links(n.c)] : "c" in n ? links(n.c) : []));

describe("markdownHref (#1126)", () => {
	test("http, https, mailto and relative links pass; everything else has no href", () => {
		expect(markdownHref("https://a.test/x")).toBe("https://a.test/x");
		expect(markdownHref("mailto:a@b.test")).toBe("mailto:a@b.test");
		expect(markdownHref("/docs/a")).toBe("/docs/a");
		for (const bad of [
			"javascript:alert(1)",
			" JaVaScRiPt:alert(1)",
			"java\tscript:alert(1)",
			"data:text/html,x",
			"vbscript:x",
			"file:///etc/passwd",
			"",
		])
			expect(markdownHref(bad), bad).toBeUndefined();
	});
});

describe("inline (#1126)", () => {
	test("a script tag and an image handler are text", () => {
		const nodes = parseInline('<script>alert(1)</script> <img src=x onerror="alert(1)">');
		expect(kinds(nodes)).toEqual(["text"]);
		expect(text(nodes)).toContain("<script>alert(1)</script>");
	});

	test("a javascript: link keeps its label and has no link node", () => {
		const nodes = parseInline("[x](javascript:alert(1))");
		expect(text(nodes)).toBe("x");
		expect(links(nodes)).toEqual([]);
	});

	test("a link with a title, a nested bracket and a balanced paren in the url", () => {
		expect(links(parseInline('[a [b]](https://x.test/a_(b) "t")'))).toEqual([
			"https://x.test/a_(b)",
		]);
	});

	test("an external link says so, a relative or mailto link does not", () => {
		const [a, b, c] = parseInline("[a](https://x.test) [b](/b) [c](mailto:c@x.test)").filter(
			(n) => n.t === "link"
		);
		expect([a, b, c].map((n) => n.t === "link" && n.external)).toEqual([true, false, false]);
	});

	test("an image is not drawn: its alt text stays", () => {
		const nodes = parseInline("![logo](https://x.test/a.png) done");
		expect(text(nodes)).toBe("logo done");
		expect(kinds(nodes)).not.toContain("link");
	});

	test("bare urls and <urls> become links, trailing punctuation stays out", () => {
		expect(links(parseInline("see https://x.test/a, and <https://y.test>."))).toEqual([
			"https://x.test/a",
			"https://y.test",
		]);
		expect(links(parseInline("(https://x.test/a_(b))"))).toEqual(["https://x.test/a_(b)"]);
		expect(links(parseInline("<javascript:alert(1)>"))).toEqual([]);
	});

	test("emphasis, strong, strike and code", () => {
		const n = parseInline("a **b** *c* ~~d~~ `e` ***f***");
		expect(kinds(n).filter((k) => k !== "text")).toEqual(["strong", "em", "del", "code", "strong"]);
		expect(text(parseInline("snake_case_name and 2 * 3 * 4"))).toBe(
			"snake_case_name and 2 * 3 * 4"
		);
	});

	test("an escape and a hard break", () => {
		expect(text(parseInline("\\*not\\* em"))).toBe("*not* em");
		expect(kinds(parseInline("a  \nb"))).toContain("br");
	});

	test("code swallows markers", () => {
		const n = parseInline("`**x**`");
		expect(n).toEqual([{ t: "code", v: "**x**" }]);
	});
});

describe("streaming heal (#1126)", () => {
	test("an unclosed ** is bold, with no raw asterisks", () => {
		const n = parseInline("**abc", true);
		expect(n).toEqual([{ t: "strong", c: [{ t: "text", v: "abc" }] }]);
		expect(text(parseInline("**abc", false))).toBe("**abc");
	});

	test("a marker with nothing after it is dropped, a half closer too", () => {
		expect(text(parseInline("abc **", true))).toBe("abc ");
		expect(parseInline("**abc*", true)).toEqual([{ t: "strong", c: [{ t: "text", v: "abc" }] }]);
		expect(text(parseInline("a `", true))).toBe("a ");
	});

	test("an unclosed code span and strike", () => {
		expect(parseInline("`ab", true)).toEqual([{ t: "code", v: "ab" }]);
		expect(kinds(parseInline("~~gone", true))).toEqual(["del"]);
	});

	test("a half-written link shows its label and no link", () => {
		for (const s of ["[abc", "[abc]", "[abc](", "[abc](https://x.te"]) {
			const n = parseInline(s, true);
			expect(links(n), s).toEqual([]);
			expect(text(n), s).not.toContain("](");
		}
		expect(links(parseInline("[abc](https://x.test)", true))).toEqual(["https://x.test"]);
	});

	test("an open code fence is a code block from its first line", () => {
		const [b] = parseBlocks("```ts\nconst a", true);
		expect(b).toEqual({ t: "code", lang: "ts", v: "const a", open: true });
		expect(parseBlocks("```", true)[0]).toMatchObject({ t: "code", open: true });
	});

	test("a closing fence arriving one backtick at a time is not code", () => {
		expect(parseBlocks("```ts\nconst a\n``", true)[0]).toMatchObject({ v: "const a", open: true });
		expect(parseBlocks("```ts\nconst a\n```", true)[0]).toMatchObject({
			v: "const a",
			open: false,
		});
	});

	test("a lone backtick pair at the end of a paragraph is not shown", () => {
		expect(text((parseBlocks("hello\n``", true)[0] as Extract<Block, { t: "p" }>).c)).toBe(
			"hello\n"
		);
	});

	test("a heading with no text yet is not drawn", () => {
		expect(parseBlocks("##", true)).toEqual([]);
	});

	test("the Stream of ```ts / const a in five chunks is code in every chunk but the first", () => {
		const chunks = ["```", "```ts", "```ts\nco", "```ts\nconst a", "```ts\nconst a = 1;\n```"];
		for (const c of chunks) expect(parseBlocks(c, true)[0]?.t, c).toBe("code");
	});
});

describe("blocks", () => {
	test("headings, rules, quotes", () => {
		const b = parseBlocks("# One\n\n---\n\n> quoted **x**\n> more");
		expect(b.map((x) => x.t)).toEqual(["heading", "hr", "quote"]);
		expect((b[2] as Extract<Block, { t: "quote" }>).c[0].t).toBe("p");
		expect(parseBlocks("#hashtag")[0].t).toBe("p");
	});

	test("lists: bullets, numbering, nesting and code inside an item", () => {
		const [list] = parseBlocks("3. a\n4. b\n   - nested\n   - two\n5. c");
		expect(list).toMatchObject({ t: "list", ordered: true, start: 3 });
		const items = (list as Extract<Block, { t: "list" }>).items;
		expect(items).toHaveLength(3);
		expect(items[1].map((x) => x.t)).toEqual(["p", "list"]);
		const [bullets] = parseBlocks("- a\n- b\ntext lazily continued");
		expect((bullets as Extract<Block, { t: "list" }>).items).toHaveLength(2);
		const [withCode] = parseBlocks("- run:\n  ```sh\n  ls\n  ```");
		expect((withCode as Extract<Block, { t: "list" }>).items[0].map((x) => x.t)).toEqual([
			"p",
			"code",
		]);
	});

	test("a list may follow a paragraph with no blank line", () => {
		expect(parseBlocks("Steps:\n- a\n- b").map((x) => x.t)).toEqual(["p", "list"]);
	});

	test("tables: alignment, ragged rows and an escaped pipe", () => {
		const [t] = parseBlocks("| a | b | c |\n|:--|:-:|--:|\n| 1 | 2 |\n| x \\| y | 3 | 4 | 5 |");
		const table = t as Extract<Block, { t: "table" }>;
		expect(table.align).toEqual(["left", "center", "right"]);
		expect(table.rows).toHaveLength(2);
		expect(table.rows[0]).toHaveLength(3);
		expect(text(table.rows[1][0])).toBe("x | y");
	});

	test("a header with no delimiter row yet is a paragraph", () => {
		expect(parseBlocks("| a | b |")[0].t).toBe("p");
		expect(parseBlocks("| a | b |\n|---|")[0].t).toBe("p");
		expect(parseBlocks("| a | b |\n|---|---|")[0].t).toBe("table");
	});

	test("an unterminated fence runs to the end and ~~~ works", () => {
		expect(parseBlocks("~~~\na\n```\nb\n~~~")[0]).toEqual({
			t: "code",
			lang: "",
			v: "a\n```\nb",
			open: false,
		});
	});
});

describe("splitBlocks", () => {
	test("splits at blank lines, never inside a fence", () => {
		expect(splitBlocks("a\n\nb\nc\n\n\n```\nx\n\ny\n```\n\nz")).toEqual([
			"a",
			"b\nc",
			"```\nx\n\ny\n```",
			"z",
		]);
	});

	test("a piece never changes once the next one has started", () => {
		const full =
			"# T\n\nfirst para\n\n- a\n- b\n\n```ts\nconst a = 1;\n\nconst b = 2;\n```\n\nlast";
		let prev: string[] = [];
		for (let n = 1; n <= full.length; n++) {
			const now = splitBlocks(full.slice(0, n));
			for (let i = 0; i < prev.length - 1; i++) expect(now[i], `${n}:${i}`).toBe(prev[i]);
			prev = now;
		}
	});
});
