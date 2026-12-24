import { describe, expect, test } from "bun:test";
import type { Block } from "../../src/lib/content/blocks.js";
import {
	defaultEmailDesign,
	type EmailDesign,
	emailBlocks,
	parseEmailDesign,
	renderEmailHtml,
	serializeEmailDesign,
} from "../../src/lib/editor/email.js";
import { readableOn } from "../../src/lib/utils/css-color.js";

// #1135: an email is a JSON of blocks; the HTML it makes has no external CSS and no way to run script.
const design = (): EmailDesign => ({
	settings: {
		subject: "Seu pedido chegou",
		preheader: "Retire hoje",
		backgroundColor: "#f1f5f9",
		canvasColor: "#ffffff",
		textColor: "#1e293b",
		accentColor: "#0f766e",
		font: "serif",
	},
	blocks: [
		{ id: "h", type: "heading", level: "1", align: "center", text: "Olá {{first_name}}" },
		{
			id: "t",
			type: "text",
			align: "left",
			text: "Seu **pedido** chegou.\nRetire com o código `{{pickup_code}}`.\n\nAbraços, _equipe_ [loja](https://a.test/loja).",
		},
		{ id: "b", type: "button", align: "center", label: "Ver pedido", url: "https://a.test/pedido" },
		{
			id: "i",
			type: "image",
			align: "left",
			src: "https://a.test/foto.jpg",
			alt: "Caixa fechada",
			href: "https://a.test/foto",
		},
		{ id: "d", type: "divider" },
		{ id: "s", type: "spacer", height: "24" },
	],
});
const html = (d = design()) => renderEmailHtml(d, { lang: "pt-BR" });
const tags = (h: string) => new Set([...h.matchAll(/<\/?([a-z][a-z0-9]*)/g)].map((m) => m[1]));
const attrs = (h: string) =>
	new Set([...h.matchAll(/<[a-z][^>]*?\s([a-z][a-z-]*)=/g)].map((m) => m[1]));

describe("email design JSON (#1135)", () => {
	test("a design survives JSON and back unchanged", () => {
		const d = design();
		expect(parseEmailDesign(serializeEmailDesign(d))).toEqual(d);
		expect(parseEmailDesign(JSON.parse(serializeEmailDesign(d)))).toEqual(d);
	});

	test("what the editor does not know is kept: extra fields, an unknown block type", () => {
		const d = design();
		d.blocks.push({ id: "x", type: "carousel", slides: [1, 2] });
		(d.blocks[0] as Block).note = "keep";
		expect(parseEmailDesign(serializeEmailDesign(d))).toEqual(d);
	});

	test("missing settings get defaults; a wrong shape is refused", () => {
		const d = parseEmailDesign({ blocks: [] });
		expect(d.settings).toEqual(defaultEmailDesign().settings);
		expect(() => parseEmailDesign("{nope")).toThrow();
		expect(() => parseEmailDesign({ blocks: "x" })).toThrow();
		expect(() => parseEmailDesign({ blocks: [{ type: "text" }] })).toThrow();
	});

	test("the block set checks what an email client needs", () => {
		const d = design();
		expect(emailBlocks.validate(d.blocks)).toEqual([]);
		const bad: Block[] = [
			{ id: "1", type: "image", align: "left", src: "https://a.test/x.png", alt: "", href: "" },
			{ id: "2", type: "button", align: "left", label: "Ir", url: "javascript:alert(1)" },
			{ id: "3", type: "image", align: "left", src: "/relative.png", alt: "x", href: "" },
		];
		expect(emailBlocks.validate(bad).map((i) => `${i.id}:${i.path}:${i.code}`)).toEqual([
			"1:alt:required",
			"2:url:invalid-url",
			"3:src:invalid-url",
		]);
	});

	test("every type has a new empty block that is a valid starting point", () => {
		expect([...emailBlocks.types]).toEqual([
			"heading",
			"text",
			"button",
			"image",
			"divider",
			"spacer",
			"columns",
			"container",
			"html",
		]);
		expect((emailBlocks.create("spacer") as Block).height).toBe("24");
	});
});

describe("renderEmailHtml (#1135)", () => {
	test("is a full document, 600 px wide, laid out with presentation tables", () => {
		const h = html();
		expect(h.startsWith("<!DOCTYPE html>")).toBe(true);
		expect(h).toContain('<html lang="pt-BR"');
		expect(h).toContain('<meta charset="utf-8">');
		expect(h).toContain("<title>Seu pedido chegou</title>");
		expect(h).toContain('width="600"');
		expect(h).toContain("max-width:600px");
		expect(h).toContain('role="presentation"');
	});

	test("needs no external CSS: no style tag, link, class, @import, url() or modern layout", () => {
		const h = html();
		for (const bad of [
			"<style",
			"<link",
			" class=",
			"@import",
			"url(",
			"var(",
			"display:flex",
			"display:grid",
			"position:",
			"<script",
			"<iframe",
			"<form",
			"<svg",
			"calc(",
		]) {
			expect(h.toLowerCase()).not.toContain(bad);
		}
		expect([...tags(h)].sort()).toEqual(
			[
				"a",
				"body",
				"br",
				"code",
				"div",
				"em",
				"h1",
				"head",
				"html",
				"img",
				"meta",
				"p",
				"strong",
				"table",
				"td",
				"title",
				"tr",
			].sort()
		);
		expect(
			[...attrs(h)].every((a) =>
				[
					"align",
					"alt",
					"bgcolor",
					"border",
					"cellpadding",
					"cellspacing",
					"charset",
					"content",
					"height",
					"href",
					"lang",
					"name",
					"rel",
					"role",
					"src",
					"style",
					"target",
					"width",
					"xmlns",
				].includes(a)
			)
		).toBe(true);
	});

	test("every block shows: its text, its link, its image and its settings colours inline", () => {
		const h = html();
		expect(h).toContain("Olá {{first_name}}");
		expect(h).toContain("<strong>pedido</strong>");
		expect(h).toContain("<em>equipe</em>");
		expect(h).toContain('href="https://a.test/loja"');
		expect(h).toContain('href="https://a.test/pedido"');
		expect(h).toContain('src="https://a.test/foto.jpg"');
		expect(h).toContain('alt="Caixa fechada"');
		expect(h).toContain("background-color:#f1f5f9");
		expect(h).toContain("background-color:#0f766e");
		expect(h).toContain("font-family:Georgia");
		expect(h).toMatch(/<br>\s*Retire com o código/);
	});

	test("the preheader is hidden text at the top", () => {
		const h = html();
		expect(h.indexOf("Retire hoje")).toBeLessThan(h.indexOf("Olá {{first_name}}"));
		expect(h).toMatch(/display:none[^"]*"[^>]*>Retire hoje/);
	});

	test("html and script in a field are text; a script link has no href; a bad colour falls back", () => {
		const d = design();
		d.blocks[1] = {
			id: "t",
			type: "text",
			align: "left",
			text: '<script>alert(1)</script> <img src=x onerror=alert(1)> [x](javascript:alert(1)) "quoted" & more',
		};
		d.blocks[2] = {
			id: "b",
			type: "button",
			align: "left",
			label: "<b>Ir</b>",
			url: "https://a.test/p",
		};
		d.blocks.push({
			id: "b2",
			type: "button",
			align: "left",
			label: "Morto",
			url: "javascript:alert(1)",
		});
		d.blocks[3] = {
			id: "i",
			type: "image",
			align: "left",
			src: "https://a.test/x.png",
			alt: '" onerror="alert(1)',
			href: "",
		};
		d.settings.accentColor = "#000;background:url(https://evil.test/x)";
		d.settings.font = "serif; color:red" as never;
		const h = html(d);
		expect(h).not.toContain("<script>");
		expect(h).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
		expect(h).toContain("&lt;img src=x onerror=alert(1)&gt;");
		expect(h).toContain("&quot;quoted&quot; &amp; more");
		expect(h).not.toContain("javascript:");
		expect(h).not.toContain("Morto");
		expect(h).toContain("&lt;b&gt;Ir&lt;/b&gt;");
		expect(h).toContain('alt="&quot; onerror=&quot;alert(1)"');
		expect(h).not.toContain("evil.test");
		expect(h).not.toContain("color:red");
		expect(h).toContain(`background-color:${defaultEmailDesign().settings.accentColor}`);
	});

	test("button text is the colour with the best contrast on the button", () => {
		expect(readableOn("#0f766e")).toBe("#ffffff");
		expect(readableOn("#fde047")).toBe("#000000");
		expect(readableOn("#ffffff")).toBe("#000000");
		expect(readableOn("#000000")).toBe("#ffffff");
		const d = design();
		d.settings.accentColor = "#fde047";
		expect(html(d)).toMatch(/color:#000000;text-decoration:none/);
	});

	test("an unknown block type draws nothing; an empty design is still a valid document", () => {
		const d = design();
		d.blocks = [{ id: "x", type: "carousel" }];
		const h = html(d);
		expect(h).not.toContain("carousel");
		expect(h).toContain("</html>");
	});
});

describe("per-block colours, padding and spacer height (#2358)", () => {
	const render = (...blocks: Block[]) => html({ ...design(), blocks });

	test("a design without the new fields renders the same HTML as before", () => {
		expect(html()).toMatchInlineSnapshot(`
		  "<!DOCTYPE html>
		  <html lang="pt-BR" xmlns="http://www.w3.org/1999/xhtml">
		  <head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Seu pedido chegou</title></head>
		  <body style="margin:0;padding:0;background-color:#f1f5f9;">
		  <div style="display:none;max-height:0;overflow:hidden;font-size:1px;line-height:1px;color:#f1f5f9;">Retire hoje</div>
		  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f1f5f9" style="background-color:#f1f5f9;"><tr><td align="center" style="padding:24px 12px;">
		  <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="width:100%;max-width:600px;background-color:#ffffff;"><tr><td style="padding:24px;font-family:Georgia,'Times New Roman',serif;font-size:16px;line-height:1.5;color:#1e293b;">
		  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="left" style="padding:0 0 16px 0;"><h1 style="margin:0;font-size:28px;line-height:1.25;font-weight:700;text-align:center;color:#1e293b;">Olá {{first_name}}</h1></td></tr></table>
		  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="left" style="padding:0 0 16px 0;"><p style="margin:0 0 12px 0;text-align:left;">Seu <strong>pedido</strong> chegou.<br>
		  Retire com o código <code style="font-family:'Courier New',Courier,monospace;background-color:#edeeef;padding:0 4px;">{{pickup_code}}</code>.</p>
		  <p style="margin:0 0 0px 0;text-align:left;">Abraços, <em>equipe</em> <a href="https://a.test/loja" target="_blank" rel="noopener noreferrer" style="color:#0f766e;text-decoration:underline;">loja</a>.</p></td></tr></table>
		  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" style="padding:0 0 16px 0;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#0f766e" style="background-color:#0f766e;border-radius:6px;"><a href="https://a.test/pedido" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 24px;font-size:16px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:6px;">Ver pedido</a></td></tr></table></td></tr></table>
		  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="left" style="padding:0 0 16px 0;"><a href="https://a.test/foto" target="_blank" rel="noopener noreferrer"><img src="https://a.test/foto.jpg" alt="Caixa fechada" width="552" style="display:block;border:0;outline:none;text-decoration:none;max-width:100%;height:auto;"></a></td></tr></table>
		  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="left" style="padding:0 0 16px 0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td height="1" style="height:1px;font-size:0;line-height:0;border-top:1px solid #d2d4d8;">&nbsp;</td></tr></table></td></tr></table>
		  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td height="24" style="height:24px;font-size:0;line-height:0;">&nbsp;</td></tr></table>
		  </td></tr></table>
		  </td></tr></table>
		  </body>
		  </html>"
		`);
		const empty = design();
		for (const b of empty.blocks) Object.assign(b, { padding: "" });
		Object.assign(empty.blocks[2], { backgroundColor: "", textColor: "" });
		expect(html(empty)).toBe(html());
		expect(emailBlocks.validate(empty.blocks)).toEqual([]);
	});

	test("a button renders its own colours inline; a value that is not #rrggbb is not written", () => {
		const button = { ...design().blocks[2], backgroundColor: "#1D4ED8", textColor: "#fafafa" };
		const out = render(button);
		expect(out).toContain('bgcolor="#1d4ed8" style="background-color:#1d4ed8;');
		expect(out).toContain("color:#fafafa;text-decoration:none");
		const bad = render({ ...button, backgroundColor: "#000;background:url(x)", textColor: "red" });
		expect(bad).toBe(render(design().blocks[2]));
	});

	test("a block padding and a free spacer height reach the HTML", () => {
		const out = render(
			{ ...design().blocks[1], padding: "8" },
			{ id: "s", type: "spacer", height: "40" }
		);
		expect(out).toContain('style="padding:8px;"');
		expect(out).toContain('height="40" style="height:40px;');
		expect(render({ id: "s", type: "spacer", height: "40px;x" })).toContain('height="24"');
		expect(render({ ...design().blocks[1], padding: "8px;x" })).toContain("padding:0 0 16px 0;");
	});

	test("the editor's set accepts the new fields and names a bad one", () => {
		const blocks: Block[] = [
			{ ...design().blocks[2], backgroundColor: "#1d4ed8", padding: "8" },
			{ id: "s", type: "spacer", height: "40" },
		];
		expect(emailBlocks.validate(blocks)).toEqual([]);
		const bad = emailBlocks.validate([{ ...design().blocks[2], textColor: "red", padding: "999" }]);
		expect(bad.map((i) => `${i.path}:${i.code}`)).toEqual([
			"textColor:invalid-color",
			"padding:invalid-option",
		]);
		expect(emailBlocks.create("spacer").height).toBe("24");
	});
});
