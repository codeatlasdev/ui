import { describe, expect, test } from "bun:test";
import { blockText, defineBlocks } from "../../src/lib/content/blocks.js";
import { safeEmailHtml } from "../../src/lib/editor/email-html.js";
import {
	emailBlocks,
	parseEmailDesign,
	renderEmailHtml,
	serializeEmailDesign,
} from "../../src/lib/editor/email.js";

// #2544: nested layouts, raw html and variables; #2535: object, image and select fields.
const text = (id: string, t: string) => ({ id, type: "text", align: "left", text: t });
const render = (blocks: unknown[]) =>
	renderEmailHtml(parseEmailDesign({ settings: {}, blocks }), { lang: "en" });

describe("columns and containers", () => {
	const two = {
		id: "c",
		type: "columns",
		columns: [{ blocks: [text("a", "Left")] }, { blocks: [text("b", "Right")] }],
	};

	test("two columns are tables that sit side by side and stack without a style block", () => {
		const html = render([two]);
		expect(html).toContain("<!--[if mso]>");
		expect(html.match(/display:inline-block;width:100%;max-width:276px/g)).toHaveLength(2);
		expect(html).not.toContain("<style");
		expect(html.indexOf("Left")).toBeLessThan(html.indexOf("Right"));
	});

	test("an image in a column takes the column's width", () => {
		const image = { id: "i", type: "image", src: "https://a.test/a.png", alt: "A" };
		expect(render([{ ...two, columns: [{ blocks: [image] }, { blocks: [] }] }])).toContain(
			'width="276"'
		);
	});

	test("a container draws its children; unknown blocks survive the round trip", () => {
		const box = {
			id: "k",
			type: "container",
			backgroundColor: "#eeeeee",
			blocks: [text("t", "Inside"), { id: "x", type: "carousel", slides: [1] }],
		};
		const design = parseEmailDesign({ settings: {}, blocks: [box] });
		expect(renderEmailHtml(design)).toContain("Inside");
		expect(parseEmailDesign(serializeEmailDesign(design))).toEqual(design);
	});

	test("broken or endless nesting does not throw", () => {
		let deep: unknown = text("z", "bottom");
		for (let i = 0; i < 5000; i++) deep = { id: `n${i}`, type: "container", blocks: [deep] };
		expect(() => render([deep, { id: "c", type: "columns", columns: [null, 3] }])).not.toThrow();
	});

	test("validation reaches nested blocks", () => {
		const issues = emailBlocks.validate([{ ...two, columns: [{ blocks: [text("a", "")] }] }]);
		expect(issues).toEqual([{ id: "a", index: 0, type: "text", path: "text", code: "required" }]);
	});
});

describe("html block", () => {
	test("keeps the layout and drops every way to run script", () => {
		const evil = [
			'<p style="color:#333;background:url(javascript:alert(1))" onclick="x()">Hi <b>you</b></p>',
			"<script>alert(1)</script><style>p{}</style><iframe src=https://a.test></iframe>",
			'<a href="javascript:alert(1)">a</a><a href="&#106;avascript:alert(1)">b</a>',
			'<a href="https://a.test/ok" target=_top>ok</a>',
			"<img src=x onerror=alert(1)><svg><script>alert(1)</script></svg>",
			'<img src="https://a.test/i.png" alt=\'"><script>alert(1)</script>\'>',
			"<<script>script>alert(1)//<p",
		].join("");
		const out = render([{ id: "h", type: "html", html: evil }]);
		expect(out).not.toMatch(/<script|<iframe|<svg|<style|onerror=|onclick=|javascript:/i);
		expect(out).toContain('<p style="color:#333">Hi <b>you</b></p>');
		expect(out).toContain('href="https://a.test/ok"');
		expect(out).toContain('src="https://a.test/i.png"');
	});

	test("keeps the entities of the text and attributes", () => {
		expect(safeEmailHtml("<p>Caf&eacute; &copy; &#8364; &lt;b&gt;</p>")).toBe(
			"<p>Caf&eacute; &copy; &#8364; &lt;b&gt;</p>"
		);
	});

	test("an unterminated tag costs no more than its length", () => {
		const hostile = [`<${"a".repeat(100_000)}`, "<a ".repeat(30_000), '<a x="'.repeat(20_000)];
		const start = performance.now();
		for (const h of hostile) expect(safeEmailHtml(h)).not.toContain("<a");
		expect(performance.now() - start).toBeLessThan(2000);
	});

	test("closes what was left open and ignores stray end tags", () => {
		expect(safeEmailHtml("</td></table><div><b>x")).toBe("<div><b>x</b></div>");
	});

	test("a link may be a variable, never a variable that becomes a scheme", () => {
		expect(safeEmailHtml('<a href="{{ unsubscribe }}">u</a>')).toContain(
			'href="{{ unsubscribe }}"'
		);
		expect(safeEmailHtml('<a href="{{x}}:alert(1)">u</a>')).not.toContain("href");
	});
});

describe("object, image and select fields", () => {
	const set = defineBlocks({
		image: {
			fields: {
				image: {
					kind: "object",
					fields: {
						src: { kind: "image", upload: async () => "u", required: true },
						alt: { kind: "short" },
					},
				},
			},
		},
		download: {
			fields: { fileId: { kind: "select", options: [{ value: 7, label: "Terms" }] } },
		},
	});

	test("the text a reader and the version diff get covers the new kinds", () => {
		const stored = { id: "1", type: "image", image: { src: "https://a.test/a.png", alt: "Door" } };
		expect(blockText(stored, set)).toEqual(["https://a.test/a.png", "Door"]);
		expect(blockText({ id: "2", type: "download", fileId: 7 }, set)).toEqual(["Terms"]);
	});

	test("new blocks have the nested shape; a stored number is valid", () => {
		expect(set.create("image", "1")).toEqual({
			id: "1",
			type: "image",
			image: { src: "", alt: "" },
		});
		expect(set.validate([{ id: "2", type: "download", fileId: 7 }])).toEqual([]);
		expect(set.validate([{ id: "2", type: "download", fileId: "7" }])[0].code).toBe(
			"invalid-option"
		);
		expect(set.validate([{ id: "1", type: "image", image: { src: "" } }])[0].path).toBe(
			"image.src"
		);
	});
});
