import { describe, expect, test } from "bun:test";
import {
	matchVariables,
	parseRich,
	renderRich,
	serializeRich,
	type Variable,
	variablesIn,
} from "../../src/lib/editor/rich.js";

// #1134: the text a template editor saves: a small inline Markdown with `{{key}}` for a variable.
const vars: Variable[] = [
	{ key: "first_name", label: "First name" },
	{ key: "order.total", label: "Order total" },
	{ key: "pickup_code", label: "Pickup code" },
];
const roundtrip = (s: string) => serializeRich(parseRich(s, vars));

describe("parseRich and serializeRich (#1134)", () => {
	test("a variable is one token in the model and `{{key}}` in the output", () => {
		const doc = parseRich("Olá {{first_name}}, seu código é {{pickup_code}}.", vars);
		expect(doc).toEqual([
			[
				{ t: "text", v: "Olá " },
				{ t: "var", key: "first_name" },
				{ t: "text", v: ", seu código é " },
				{ t: "var", key: "pickup_code" },
				{ t: "text", v: "." },
			],
		]);
		expect(serializeRich(doc)).toBe("Olá {{first_name}}, seu código é {{pickup_code}}.");
	});

	test("output keeps every variable, in order, through a round trip", () => {
		const src = "**Pedido {{order.total}}**\n*Obrigado, {{first_name}}!* `{{pickup_code}}`";
		expect(roundtrip(src)).toBe(src);
		expect(variablesIn(roundtrip(src))).toEqual(["order.total", "first_name", "pickup_code"]);
	});

	test("bold, italic and code marks survive; paragraphs are lines", () => {
		const doc = parseRich("a **b** *c* `d`\n\nfim", vars);
		expect(doc.length).toBe(3);
		expect(doc[0]).toEqual([
			{ t: "text", v: "a " },
			{ t: "text", v: "b", bold: true },
			{ t: "text", v: " " },
			{ t: "text", v: "c", italic: true },
			{ t: "text", v: " " },
			{ t: "text", v: "d", code: true },
		]);
		expect(doc[1]).toEqual([]);
		expect(roundtrip("a **b** *c* `d`\n\nfim")).toBe("a **b** *c* `d`\n\nfim");
	});

	test("a variable inside bold stays a token and the marks wrap the text around it", () => {
		const doc = parseRich("**Olá {{first_name}}!**", vars);
		expect(doc[0]).toEqual([
			{ t: "text", v: "Olá ", bold: true },
			{ t: "var", key: "first_name", bold: true },
			{ t: "text", v: "!", bold: true },
		]);
		expect(serializeRich(doc)).toBe("**Olá {{first_name}}!**");
	});

	test("a name that is not in the list stays plain text, and keeps its braces", () => {
		const doc = parseRich("{{coupon}} e {{first_name}}", vars);
		expect(doc[0]).toEqual([
			{ t: "text", v: "{{coupon}} e " },
			{ t: "var", key: "first_name" },
		]);
		expect(serializeRich(doc)).toBe("{{coupon}} e {{first_name}}");
	});

	test("characters that look like marks are escaped, so text never turns into a mark", () => {
		const doc: ReturnType<typeof parseRich> = [
			[{ t: "text", v: "2 * 3 = 6, a_b, `x`, [y](z), ~w~" }],
		];
		const out = serializeRich(doc);
		expect(parseRich(out, vars)).toEqual(doc);
	});

	test("a link or html in the source is text, never a mark", () => {
		expect(
			parseRich("<b>oi</b> https://a.test/x", vars)[0]
				.map((s) => (s.t === "text" ? s.v : s.key))
				.join("")
		).toBe("<b>oi</b> https://a.test/x");
		expect(
			parseRich("[site](https://a.test)", vars)[0].every((s) => s.t === "text" && !s.bold)
		).toBe(true);
	});

	test("space at the edge of a mark is moved outside it, so the mark still parses", () => {
		const doc = [
			[
				{ t: "text", v: "a" },
				{ t: "text", v: " b ", bold: true },
				{ t: "text", v: "c" },
			],
		] as ReturnType<typeof parseRich>;
		expect(serializeRich(doc)).toBe("a **b** c");
	});

	test("nested marks and a mark next to a word round trip", () => {
		for (const src of ["***x***", "**a *b* c**", "pre*fix*", "`a``b`"])
			expect(roundtrip(src)).toBe(src === "`a``b`" ? "`ab`" : src);
	});

	test("adjacent text with the same marks is one run", () => {
		expect(
			serializeRich([
				[
					{ t: "text", v: "a", bold: true },
					{ t: "text", v: "b", bold: true },
				],
			])
		).toBe("**ab**");
	});
});

describe("matchVariables (#1134)", () => {
	test("matches the label or the key, ignoring case and accents, label hits first", () => {
		const list: Variable[] = [...vars, { key: "endereço", label: "Address" }];
		expect(matchVariables(list, "").map((v) => v.key)).toEqual(list.map((v) => v.key));
		expect(matchVariables(list, "FIRST").map((v) => v.key)).toEqual(["first_name"]);
		expect(matchVariables(list, "total").map((v) => v.key)).toEqual(["order.total"]);
		expect(matchVariables(list, "endereco").map((v) => v.key)).toEqual(["endereço"]);
		expect(matchVariables(list, "zzz")).toEqual([]);
	});
});

describe("renderRich (#1134)", () => {
	test("replaces each variable with its value and leaves an unknown one as written", () => {
		expect(renderRich("Olá {{first_name}} {{x}}", { first_name: "Ana" })).toBe("Olá Ana {{x}}");
	});
});

// #2321: strikethrough is kept, and a chat app's markup is a dialect of its own.
describe("strikethrough (#2321)", () => {
	test("`~~x~~` loads as strikethrough and saves back, nested too", () => {
		expect(parseRich("~~gone~~", vars)[0]).toEqual([{ t: "text", v: "gone", strike: true }]);
		for (const src of [
			"~~gone~~",
			"a ~~b **c** d~~ e",
			"**a ~~b~~ c**",
			"*~~x~~*",
			"~~Oi {{first_name}}~~",
			"~~`a`~~ \\~b\\~",
		])
			expect(roundtrip(src)).toBe(src);
	});

	test("a single tilde is still text in the default dialect", () => {
		expect(roundtrip("~gone~")).toBe("\\~gone\\~");
	});
});

describe("chat dialect (#2321)", () => {
	const chat = (s: string) => serializeRich(parseRich(s, vars, "chat"), "chat");

	test("`*bold*`, `_italic_`, `~strike~` and triple backticks are the marks", () => {
		const doc = parseRich("*a* _b_ ~c~ ```d *e*```", vars, "chat");
		expect(doc[0].filter((s) => s.t === "text" && s.v !== " ")).toEqual([
			{ t: "text", v: "a", bold: true },
			{ t: "text", v: "b", italic: true },
			{ t: "text", v: "c", strike: true },
			{ t: "text", v: "d *e*", code: true },
		]);
		const marked = (v: string, mark: object) => ({ t: "text" as const, v, ...mark });
		expect(
			serializeRich(
				[
					[
						marked("a", { bold: true }),
						marked(" ", {}),
						marked("b", { italic: true }),
						marked(" ", {}),
						marked("c", { strike: true }),
						marked(" ", {}),
						marked("d", { code: true }),
					],
				],
				"chat"
			)
		).toBe("*a* _b_ ~c~ ```d```");
	});

	test("a chat string with variables loads and saves back unchanged", () => {
		for (const src of [
			"*Pedido {{order.total}}*\n_Olá, {{first_name}}!_ ~{{pickup_code}}~",
			"_a *b ~c~* d_ e",
			"*_x_*",
			"2 * 3 = 6, a_b_c, snake_{{first_name}}_x",
			"**x** __y__ ~~z~~ *a**b* * not * `one`",
			"C:\\temp \\*kept\\* [a](b) <b> https://a.test/_x_y",
			"```\nfirst *line*\nlast\n```",
		])
			expect(chat(src)).toBe(src);
	});

	test("a variable inside a mark is a token that keeps it", () => {
		expect(parseRich("*{{first_name}}*", vars, "chat")[0]).toEqual([
			{ t: "var", key: "first_name", bold: true },
		]);
	});
});
