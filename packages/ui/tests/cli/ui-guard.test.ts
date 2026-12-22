import { afterAll, describe, expect, it } from "bun:test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { runGuard } from "../../src/cli/ui-guard-run.ts";
import { GUARD_RULES, guardSource } from "../../src/cli/ui-guard.ts";
import { cleanTmp, tmpDir } from "../_helpers/tmp";

afterAll(cleanTmp);

const rules = (file: string, src: string, allow: string[] = []) =>
	guardSource(file, src, { allow }).map((v) => `${v.rule}:${v.line}`);

describe("ui guard: styles", () => {
	it("flags a hex color in a style block and in a .css file, with the line", () => {
		expect(rules("A.svelte", "<p>x</p>\n<style>\n  .a { color: #ff0000; }\n</style>")).toEqual([
			"hex:3",
		]);
		expect(rules("app.css", ".a {\n  background: #fff;\n}")).toEqual(["hex:2"]);
	});

	it("a colour function or a named colour is a literal colour too (#1712)", () => {
		expect(
			rules(
				"app.css",
				".a { color: rgb(255 0 0); }\n.b { background: oklch(0 0 0 / 0.5); }\n.c { border-color: hsl(0 0% 100%); }\n.d { fill: white; }\n.e { background: linear-gradient(transparent, oklab(0 0 0 / 0.7)); }"
			)
		).toEqual(["hex:1", "hex:2", "hex:3", "hex:4", "hex:5"]);
		// A token's definition, a var() fallback, a colour function over tokens and keywords are not literals.
		expect(
			rules(
				"app.css",
				":root { --brand: oklch(0.6 0.2 30); }\n.a { color: var(--ca-text-primary, oklch(0 0 0)); background: color-mix(in oklab, var(--ca-brand-main) 20%, transparent); border-color: currentColor; outline-color: transparent; }\n.b { color: oklch(from var(--ca-brand-main) l c h / 0.5); }"
			)
		).toEqual([]);
	});

	it("a hex inside an attribute selector matches text, it paints nothing (#1716)", () => {
		const css = ".a [style*='--shiki-light:#66707B'] { color: var(--ca-text-hint); }";
		expect(rules("app.css", css)).toEqual([]);
		expect(rules("app.css", ".a [data-x] { color: #66707b; }")).toEqual(["hex:1"]);
	});

	it("flags a raw px size but not 0px, 1px hairlines, media queries or a token fallback", () => {
		expect(rules("app.css", ".a { padding: 12px; }")).toEqual(["px:1"]);
		expect(
			rules("app.css", ".a { border: 1px solid var(--ca-edge-separator); margin: 0px; }")
		).toEqual([]);
		expect(
			rules("app.css", "@media (min-width: 900px) { .a { color: var(--ca-text-primary) } }")
		).toEqual([]);
		expect(rules("app.css", ".a { padding: var(--ca-space-3, 12px); }")).toEqual([]);
	});

	it("flags an inline style attribute that sets anything but a custom property", () => {
		expect(rules("A.svelte", '<div style="padding: 20px">x</div>')).toEqual(["inline-style:1"]);
		expect(rules("A.svelte", '<div style="--bar-w:{pct}%">x</div>')).toEqual([]);
	});

	it("flags :global(.ca-*) outside the allow-list and accepts it inside", () => {
		const src = "<style>\n:global(.ca-btn) { height: var(--ca-space-10); }\n</style>";
		expect(rules("A.svelte", src)).toEqual(["global-ca:2"]);
		expect(
			rules("src/lib/overrides.css", ":global(.ca-btn) { height: var(--ca-space-10); }", [
				"src/lib/overrides.css",
			])
		).toEqual([]);
	});

	it("a ca-ui-workaround marker on the line or above excuses any rule", () => {
		expect(
			rules("app.css", "/* ca-ui-workaround(#12): no token for this */\n.a { color: #123456; }")
		).toEqual([]);
	});

	it("a pending marker (no issue yet) excuses the rule like a numbered one (#1081)", () => {
		expect(
			rules("app.css", "/* ca-ui-workaround(pending: no token for this) */\n.a { color: #123456; }")
		).toEqual([]);
		expect(
			rules("app.css", ".a { color: #123456; } /* ca-ui-workaround(pendente: sem token) */")
		).toEqual([]);
		expect(rules("app.css", "/* ca-ui-workaround(soon) */\n.a { color: #123456; }")).toEqual([
			"hex:2",
		]);
	});

	it("ignores comments", () => {
		expect(
			rules("app.css", "/* color: #fff; padding: 12px */\n.a { color: var(--ca-text-primary); }")
		).toEqual([]);
	});
});

describe("ui guard: strings in markup", () => {
	it("flags visible text written in a .svelte template, not text from a function", () => {
		expect(rules("A.svelte", "<h1>Welcome back</h1>")).toEqual(["i18n-literal:1"]);
		expect(rules("A.svelte", "<h1>{t.welcome}</h1>")).toEqual([]);
		expect(rules("A.svelte", '<Button label="Save changes" />')).toEqual(["i18n-literal:1"]);
		expect(rules("A.svelte", "<Button label={t.save} />")).toEqual([]);
	});

	it("ignores code, numbers, symbols and attributes that are not text", () => {
		expect(
			rules(
				"A.svelte",
				'<script>const a = "Hello there";</script>\n<div class="a b" id="x" data-x="Some text">{n}</div>'
			)
		).toEqual([]);
		expect(rules("A.svelte", "<span>12</span><span>—</span>")).toEqual([]);
	});

	it("reads only .svelte and .astro for text", () => {
		expect(rules("a.ts", "const s = '<h1>Welcome back</h1>';")).toEqual([]);
	});
});

describe("ui guard: forbidden terms (#1156)", () => {
	const terms = [{ term: "Cliente", use: "Contato" }, "Usuário", "Fale conosco"];
	const found = (src: string, forbiddenTerms: unknown[] = terms) =>
		guardSource("A.svelte", src, {
			forbiddenTerms,
			rules: ["forbidden-term"],
		} as Parameters<typeof guardSource>[2]).map((v) => `${v.rule}:${v.line} ${v.message}`);

	it("flags a configured term in template text and text attributes, with the line", () => {
		const src =
			'<script>\n  import { TextField } from "@codeatlasdev/ui";\n</script>\n<h1>Novo cliente</h1>\n<TextField label="Nome do usuário" />';
		const out = found(src);
		expect(out.map((o) => o.split(" ")[0])).toEqual(["forbidden-term:4", "forbidden-term:5"]);
		expect(out[0]).toContain('"cliente"');
		expect(out[0]).toContain('"Contato"');
		expect(out[1]).toContain('"usuário"');
	});

	it("matches whole words in any case, a phrase across a line break", () => {
		expect(found("<p>Clientela e clientes</p>")).toEqual([]);
		expect(found("<p>CLIENTE</p>").map((o) => o.split(" ")[0])).toEqual(["forbidden-term:1"]);
		expect(found("<p>\n  Bem-vindo,\n  cliente\n</p>").map((o) => o.split(" ")[0])).toEqual([
			"forbidden-term:3",
		]);
		expect(found("<p>Fale\n  conosco</p>").map((o) => o.split(" ")[0])).toEqual([
			"forbidden-term:1",
		]);
	});

	it("caseSensitive matches only the case written in the config", () => {
		const exact = [{ term: "Cliente", caseSensitive: true }];
		expect(found("<p>cliente</p>", exact)).toEqual([]);
		expect(found("<p>Cliente</p>", exact).length).toBe(1);
	});

	it("comments, script, style, expressions and non-text attributes are not copy", () => {
		const src = [
			"<script>",
			"  // Cliente",
			'  const cliente = { nome: "Cliente" };',
			"</script>",
			"<!-- Cliente -->",
			'<div class="cliente" data-role="Cliente" title={cliente.nome}>{cliente.nome}</div>',
			"<style>",
			"  /* Cliente */",
			"  .cliente { color: var(--ca-text-primary); }",
			"</style>",
		].join("\n");
		expect(found(src)).toEqual([]);
	});

	it("a ca-ui-workaround marker on the line or above excuses it", () => {
		expect(found("<!-- ca-ui-workaround(pending: legal name) -->\n<p>Cliente</p>")).toEqual([]);
	});

	it("runGuard prints file:line for a term from the options", () => {
		const dir = tmpDir("ca-guard-terms-");
		mkdirSync(join(dir, "src/routes"), { recursive: true });
		writeFileSync(join(dir, "src/routes/+page.svelte"), "<h1>Lista</h1>\n<p>Cliente novo</p>\n");
		const lines: string[] = [];
		const options = { cwd: dir, forbiddenTerms: terms, log: (l: string) => lines.push(l) };
		expect(runGuard(["src"], options as Parameters<typeof runGuard>[1])).toBe(1);
		expect(lines.join("\n")).toContain("src/routes/+page.svelte:2 forbidden-term");
	});
});

describe("ui guard: hard navigation (#1155)", () => {
	const nav = (file: string, src: string, reloadRoutes?: string[]) =>
		guardSource(file, src, { reloadRoutes, rules: ["hard-navigation"] }).map(
			(v) => `${v.rule}:${v.line}`
		);

	it("flags href, assign, replace and location to an internal path", () => {
		const src = [
			"export function go(id: string) {",
			'  location.href = "/orders";',
			"  window.location.href = '/x';",
			`  location.assign(\`/orders/\${id}\`);`,
			'  window.location.replace("../login?next=/");',
			"  document.location = '/y';",
			'  location = "?page=2";',
			"}",
		].join("\n");
		expect(nav("src/lib/nav.ts", src)).toEqual(
			[2, 3, 4, 5, 6, 7].map((l) => `hard-navigation:${l}`)
		);
	});

	it("flags it in a .svelte script and an event handler", () => {
		const src = [
			'<script lang="ts">',
			'  const out = () => { location.href = "/dashboard"; };',
			"</script>",
			'<button onclick={() => (window.location.href = "/x")}>{m.go}</button>',
		].join("\n");
		expect(nav("A.svelte", src)).toEqual(["hard-navigation:2", "hard-navigation:4"]);
	});

	it("names the path and the fix in the message", () => {
		const [v] = guardSource("a.ts", 'location.href = "/orders";', { rules: ["hard-navigation"] });
		expect(v?.message).toContain('"/orders"');
		expect(v?.message).toContain("goto()");
		expect(v?.message).toContain("reloadRoutes");
	});

	it("base from $app/paths is still the app's own origin", () => {
		expect(nav("a.ts", `location.href = \`\${base}/orders\`;`)).toEqual(["hard-navigation:1"]);
	});

	it("external URLs, hashes and unknown targets are not flagged", () => {
		const src = [
			'location.href = "https://example.com/x";',
			'location.assign("mailto:a@b.co");',
			'window.location.href = "//cdn.example.com/x";',
			'location.href = "#top";',
			"location.replace(url);",
			`location.href = \`\${apiOrigin}/x\`;`,
			'<a href="/orders">{m.orders}</a>',
		].join("\n");
		expect(nav("A.svelte", src)).toEqual([]);
	});

	it("reads, comparisons, comments and locals are not navigation", () => {
		const src = [
			'if (location.href === "/x") go();',
			"const here = location.pathname;",
			'// location.href = "/x";',
			'/* location.assign("/x") */',
			'let location = "/x";',
			'let { location = "/x", b } = $props();',
			'url.location = "/x";',
		].join("\n");
		expect(nav("a.ts", src)).toEqual([]);
	});

	it("reloadRoutes allows exact routes and /prefix/* globs", () => {
		const src = [
			'location.href = "/logout";',
			'location.href = "/logout?next=/";',
			'location.assign("/auth/callback");',
			'location.href = "/orders";',
		].join("\n");
		expect(nav("a.ts", src, ["/logout", "/auth/*"])).toEqual(["hard-navigation:4"]);
	});

	it("a ca-ui-workaround marker on the line or above excuses it", () => {
		const src = '// ca-ui-workaround(pending: SSO must reload)\nlocation.href = "/sso";';
		expect(nav("a.ts", src)).toEqual([]);
	});

	it("runGuard reads .ts for this rule only and skips test files", () => {
		const dir = tmpDir("ca-guard-nav-");
		const files = {
			"src/lib/nav.ts": 'export const go = () => {\n  location.href = "/x";\n};\n',
			"src/lib/css.ts": 'export const css = "<style>.a { color: #fff; }</style>";\n',
			"src/lib/nav.test.ts": 'location.href = "/x";\n',
		};
		for (const [p, c] of Object.entries(files)) {
			mkdirSync(dirname(join(dir, p)), { recursive: true });
			writeFileSync(join(dir, p), c);
		}
		const lines: string[] = [];
		expect(runGuard(["src"], { cwd: dir, log: (l) => lines.push(l) })).toBe(1);
		expect(lines.filter((l) => l.startsWith("src/"))).toEqual([
			expect.stringContaining("src/lib/nav.ts:2 hard-navigation"),
		]);
	});
});

describe("runGuard", () => {
	const setup = (files: Record<string, string>) => {
		const dir = tmpDir("ca-guard-");
		for (const [p, c] of Object.entries(files)) {
			mkdirSync(dirname(join(dir, p)), { recursive: true });
			writeFileSync(join(dir, p), c);
		}
		return dir;
	};

	it("prints file:line rule message and exits 1 when something is flagged", () => {
		const dir = setup({ "src/a.css": ".a { color: #f00 }\n" });
		const lines: string[] = [];
		expect(runGuard(["src"], { cwd: dir, log: (l) => lines.push(l) })).toBe(1);
		expect(lines.join("\n")).toContain("src/a.css:1 hex");
	});

	it("exits 0 on a clean tree and skips node_modules", () => {
		const dir = setup({
			"src/a.css": ".a { color: var(--ca-text-primary) }\n",
			"src/node_modules/x/b.css": ".a { color: #fff }\n",
		});
		expect(runGuard(["src"], { cwd: dir, log: () => {} })).toBe(0);
	});

	it("takes the allow-list from the options", () => {
		const dir = setup({ "src/o.css": ":global(.ca-btn) { height: var(--ca-space-10) }\n" });
		expect(runGuard(["src"], { cwd: dir, allow: ["src/o.css"], log: () => {} })).toBe(0);
		expect(runGuard(["src"], { cwd: dir, log: () => {} })).toBe(1);
	});
});

describe("ui guard: layout rules (#920)", () => {
	it("layout-css: spacing in rem/em off the scale, not a token or 0", () => {
		expect(rules("app.css", ".a { padding: 1.3rem 0.5em; }")).toEqual(["layout-css:1"]);
		expect(rules("app.css", ".a { gap: var(--ca-space-4); margin: 0; padding: auto; }")).toEqual(
			[]
		);
		expect(rules("app.css", ".a { width: 2rem; }")).toEqual([]);
	});

	it("layout-css: a property that only contains the word is not spacing", () => {
		expect(rules("app.css", ".a { --card-padding: 1.5rem; }")).toEqual([]);
		expect(rules("app.css", ".a { scroll-margin-top: 4rem; }")).toEqual([]);
		expect(rules("app.css", ".a { scroll-padding: 2rem; }")).toEqual([]);
		expect(rules("app.css", ".a { margin-top: 4rem; }")).toEqual(["layout-css:1"]);
		expect(rules("app.css", ".a { padding-inline: 1.3rem; }")).toEqual(["layout-css:1"]);
	});

	it("breakpoint: a media width off the 600/900/1200/1536 scale", () => {
		expect(
			rules("app.css", "@media (max-width: 768px) { .a { color: var(--ca-text-primary) } }")
		).toEqual(["breakpoint:1"]);
		expect(
			rules(
				"app.css",
				"@media (max-width: 899.98px) { .a {} } @media (min-width: 1536px) { .b {} }"
			)
		).toEqual([]);
		// A container query answers the component's own width: any threshold is fine.
		expect(rules("app.css", "@container (min-width: 37rem) { .a {} }")).toEqual([]);
	});

	it("breakpoint: every width condition of one query is checked, not only the first", () => {
		const out = rules("app.css", "@media (min-width: 600px) and (max-width: 900px) { .a {} }");
		expect(out).toEqual(["breakpoint:1"]);
		expect(
			rules("app.css", "@media (min-width: 600px) and (max-width: 899.98px) { .a {} }")
		).toEqual([]);
		expect(rules("app.css", "@media (min-width: 700px) and (max-width: 1000px) { .a {} }")).toEqual(
			["breakpoint:1", "breakpoint:1"]
		);
	});

	it("vh-offset: a magic offset subtracted from the viewport height", () => {
		expect(rules("app.css", ".a { height: calc(var(--ca-vh) - 17rem); }")).toEqual(["vh-offset:1"]);
		expect(
			rules("app.css", ".a { height: calc(var(--ca-vh) - var(--ca-shell-inset-bottom)); }")
		).toEqual([]);
	});

	it("fixed-width-row: a growing nowrap item that cannot shrink", () => {
		expect(rules("app.css", ".t { flex: 1; white-space: nowrap; }")).toEqual(["fixed-width-row:1"]);
		expect(
			rules("app.css", ".t { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; }")
		).toEqual([]);
		expect(rules("app.css", ".t { white-space: nowrap; }")).toEqual([]);
	});

	it("fixed-width-row: overflow hidden, auto or scroll already lets the item shrink", () => {
		for (const o of ["hidden", "auto", "scroll"])
			expect(
				rules(
					"app.css",
					`.t { flex: 1; white-space: nowrap; overflow: ${o}; text-overflow: ellipsis; }`
				)
			).toEqual([]);
		expect(rules("app.css", ".t { flex: 1; white-space: nowrap; overflow: visible; }")).toEqual([
			"fixed-width-row:1",
		]);
	});

	it("nested-surface: a Card or Surface directly inside another", () => {
		const nested =
			'<script>import { Card } from "@codeatlasdev/ui";</script>\n<Card>\n  <Card>x</Card>\n</Card>';
		expect(rules("A.svelte", nested).filter((r) => r.startsWith("nested-surface"))).toEqual([
			"nested-surface:3",
		]);
		const ok = "<Card>\n  <section><p>{t.a}</p></section>\n</Card>";
		expect(rules("A.svelte", ok).filter((r) => r.startsWith("nested-surface"))).toEqual([]);
	});

	it("nested-surface: sibling self-closing surfaces are not nesting", () => {
		const siblings = "<Card skeleton />\n<Card skeleton />";
		expect(rules("A.svelte", siblings)).toEqual([]);
		const inner = "<Card>\n  <Card skeleton />\n</Card>";
		expect(rules("A.svelte", inner)).toEqual(["nested-surface:2"]);
	});

	it("nested-surface: an arrow function in an attribute does not hide real nesting", () => {
		const src = "<Card onclick={() => go()}>\n  <Card>x</Card>\n</Card>";
		expect(rules("A.svelte", src)).toEqual(["nested-surface:2"]);
	});

	it("nested-surface: .astro markup gets the same two cases", () => {
		expect(rules("A.astro", "<Card skeleton />\n<Card skeleton />")).toEqual([]);
		expect(rules("A.astro", "<Card onclick={() => go()}>\n  <Card>x</Card>\n</Card>")).toEqual([
			"nested-surface:2",
		]);
	});

	// #1318: Card always draws a frame, so a Card anywhere inside another is a second frame, also
	// through a wrapper or after other content. A page layout in between is a page shown inside a
	// frame (a demo, a preview), not nesting. Surface keeps the first-child rule: a tinted Surface
	// further down a Card is a tonal block, not a frame.
	it("nested-surface: a Card at any depth inside a Card, unless a page sits between", () => {
		const deep = "<Card>\n  <p>{t.a}</p>\n  <div>\n    <Card>x</Card>\n  </div>\n</Card>";
		expect(rules("A.svelte", deep).filter((r) => r.startsWith("nested-surface"))).toEqual([
			"nested-surface:4",
		]);
		const page = "<Card>\n  <PageShell title={t.a}>\n    <Card>x</Card>\n  </PageShell>\n</Card>";
		expect(rules("A.svelte", page).filter((r) => r.startsWith("nested-surface"))).toEqual([]);
		const tonal = '<Card>\n  <p>{t.a}</p>\n  <Surface tone="brand">x</Surface>\n</Card>';
		expect(rules("A.svelte", tonal).filter((r) => r.startsWith("nested-surface"))).toEqual([]);
	});

	// #1318: one gutter per level (layout-principles rule 1). AppList, AppForm and AppSettings pad the
	// page themselves; inside a PageShell they must be `embedded` or the gutter is applied twice.
	it("gutter: a page layout inside a PageShell without embedded", () => {
		const twice =
			"<PageShell title={t.a}>\n  <div>\n    <AppList title={t.b} />\n  </div>\n</PageShell>";
		expect(rules("A.svelte", twice)).toEqual(["gutter:3"]);
		const once = "<PageShell title={t.a}>\n  <AppForm title={t.b} embedded />\n</PageShell>";
		expect(rules("A.svelte", once)).toEqual([]);
		expect(rules("A.svelte", "<AppSettings title={t.a} />")).toEqual([]);
	});

	// #1318: the top edge mirror of safe-area-bottom: a fixed bar against the top of the screen sits
	// under the notch or the status bar unless it adds the safe area.
	it("safe-area-top: a fixed bar on the top edge without the safe area", () => {
		expect(rules("app.css", ".bar { position: fixed; top: 0; left: 0; right: 0; }")).toEqual([
			"safe-area-top:1",
		]);
		for (const ok of [
			".bar { position: fixed; top: 0; padding-top: var(--ca-safe-top); }",
			".bar { position: fixed; top: 0; padding-top: env(safe-area-inset-top); }",
			".bar { position: sticky; top: 0; }",
			".sheet { position: fixed; top: 0; bottom: 0; }",
			".bar { position: fixed; top: var(--ca-space-4); }",
		])
			expect(rules("app.css", ok), ok).toEqual([]);
	});

	it("rules can be chosen", () => {
		const src = ".a { padding: 1.3rem; height: calc(var(--ca-vh) - 2rem); }";
		expect(guardSource("app.css", src, { rules: ["vh-offset"] }).map((v) => v.rule)).toEqual([
			"vh-offset",
		]);
	});
});

describe("ui guard: mobile rules (#1154)", () => {
	const MOBILE = ["viewport-unit", "fixed-bottom-offset", "safe-area-bottom"] as const;
	type Rules = NonNullable<Parameters<typeof guardSource>[2]>["rules"];
	const mobile = (file: string, src: string, only: readonly string[] = MOBILE) =>
		guardSource(file, src, { rules: only as Rules }).map((v) => `${v.rule}:${v.line}`);

	it("viewport-unit: a height in 100vh, dvh, svh or lvh", () => {
		const src = [
			".a { height: 100vh; }",
			".b { min-height: 100dvh; }",
			".c { max-height: calc(100svh - var(--ca-space-4)); }",
			".d { block-size: 100lvh; }",
		].join("\n");
		expect(mobile("app.css", src)).toEqual([1, 2, 3, 4].map((l) => `viewport-unit:${l}`));
	});

	it("viewport-unit: a .svelte style block, with the token named", () => {
		const src = "<div>{x}</div>\n<style>\n  .page { min-height: 100vh; }\n</style>";
		const out = guardSource("A.svelte", src, { rules: MOBILE as Rules });
		expect(out.map((v) => `${v.rule}:${v.line}`)).toEqual(["viewport-unit:3"]);
		expect(out[0]?.message).toContain("var(--ca-vh)");
	});

	it("viewport-unit: the token, its fallback and @supports are fine", () => {
		const src = [
			".a { height: var(--ca-vh); min-height: var(--ca-vh-min); }",
			".b { height: var(--ca-vh, 100vh); }",
			"@supports (height: 100dvh) { .c { height: var(--ca-vh); } }",
		].join("\n");
		expect(mobile("app.css", src)).toEqual([]);
	});

	it("fixed-bottom-offset: a fixed box with a literal bottom", () => {
		const src = [
			".fab { position: fixed; bottom: 64px; right: var(--ca-space-4); }",
			".bar {\n  position: fixed;\n  inset-block-end: 4.5rem;\n}",
			".pill { position: fixed; inset: auto var(--ca-space-4) 72px; }",
		].join("\n");
		expect(mobile("app.css", src, ["fixed-bottom-offset"])).toEqual([
			"fixed-bottom-offset:1",
			"fixed-bottom-offset:4",
			"fixed-bottom-offset:6",
		]);
	});

	it("fixed-bottom-offset: a token offset or a box that is not fixed", () => {
		const src = [
			".a { position: fixed; bottom: calc(var(--ca-bottom-nav-h) + var(--ca-safe-bottom)); }",
			".b { position: fixed; bottom: var(--ca-space-4); }",
			".c { position: absolute; bottom: 64px; }",
			".d { position: fixed; bottom: max(16px, var(--ca-safe-bottom)); }",
		].join("\n");
		expect(mobile("app.css", src, ["fixed-bottom-offset"])).toEqual([]);
	});

	it("safe-area-bottom: a fixed bottom bar without the safe area", () => {
		const src = [
			".bar { position: fixed; left: 0; right: 0; bottom: 0; padding: var(--ca-space-3); }",
			".nav { position: fixed; inset-inline: 0; inset-block-end: 0; }",
			".dock { position: fixed; inset: auto 0 0; }",
		].join("\n");
		const out = guardSource("app.css", src, { rules: ["safe-area-bottom"] as Rules });
		expect(out.map((v) => `${v.rule}:${v.line}`)).toEqual(
			[1, 2, 3].map((l) => `safe-area-bottom:${l}`)
		);
		expect(out[0]?.message).toContain("var(--ca-safe-bottom)");
	});

	it("safe-area-bottom: the token, env() or a full-height box", () => {
		const src = [
			".a { position: fixed; bottom: 0; padding-bottom: var(--ca-safe-bottom); }",
			".b { position: fixed; bottom: 0; padding-block-end: env(safe-area-inset-bottom); }",
			".scrim { position: fixed; top: 0; right: 0; bottom: 0; left: 0; }",
			".overlay { position: fixed; inset: 0; }",
			".c { position: absolute; bottom: 0; }",
		].join("\n");
		expect(mobile("app.css", src, ["safe-area-bottom"])).toEqual([]);
	});

	it("a ca-ui-workaround marker on the line or above excuses them", () => {
		const src = "/* ca-ui-workaround(pending: kiosk build) */\n.a { height: 100vh; }";
		expect(mobile("app.css", src)).toEqual([]);
	});

	it("runGuard prints file:line for a component style block", () => {
		const dir = tmpDir("ca-guard-mobile-");
		mkdirSync(join(dir, "src/routes"), { recursive: true });
		const page = "<div>{m.x}</div>\n<style>\n  .bar { position: fixed; bottom: 0; }\n</style>\n";
		writeFileSync(join(dir, "src/routes/+page.svelte"), page);
		const lines: string[] = [];
		const options = { cwd: dir, rules: MOBILE as Rules, log: (l: string) => lines.push(l) };
		expect(runGuard(["src"], options)).toBe(1);
		expect(lines.join("\n")).toContain("src/routes/+page.svelte:3 safe-area-bottom");
	});
});

describe("ui guard: breakpoint convention (#916)", () => {
	it("max-width is the scale minus 0.02px, min-width the full value", () => {
		const out = guardSource(
			"app.css",
			"@media (max-width: 900px) { .a {} }\n@media (max-width: 1100px) { .b {} }"
		);
		expect(out.map((v) => `${v.rule}:${v.line}`)).toEqual(["breakpoint:1", "breakpoint:2"]);
		expect(out[0]?.message).toContain("899.98px");
		expect(
			rules("app.css", "@media (max-width: 899.98px) { .a {} } @media (min-width: 900px) { .b {} }")
		).toEqual([]);
		expect(rules("app.css", "@media (min-width: 899.98px) { .a {} }")).toEqual(["breakpoint:1"]);
	});
});

const bin = join(import.meta.dir, "../../bin/codeatlas-ui.ts");

describe("codeatlas-ui lint --rules (#920)", () => {
	const lint = (...args: string[]) => {
		const r = Bun.spawnSync(["bun", bin, "lint", ...args], { cwd: tmpDir("ca-guard-cli-") });
		return { code: r.exitCode, out: r.stdout.toString(), err: r.stderr.toString() };
	};

	it("a bare --rules lists every rule and exits 0", () => {
		const r = lint("--rules");
		expect(r.code).toBe(0);
		for (const rule of GUARD_RULES) expect(r.out).toContain(rule);
	});

	it("an unknown rule exits 2 and names it", () => {
		const r = lint("--rules", "hex,nope");
		expect(r.code).toBe(2);
		expect(r.err).toContain("unknown rule: nope");
	});

	it("lists forbidden-term (#1156)", () => {
		expect(lint("--rules").out).toContain("forbidden-term");
	});

	it("lists hard-navigation (#1155)", () => {
		expect(lint("--rules").out).toContain("hard-navigation");
	});

	it("lists the mobile rules (#1154)", () => {
		const out = lint("--rules").out;
		for (const rule of ["viewport-unit", "fixed-bottom-offset", "safe-area-bottom"])
			expect(out).toContain(rule);
	});
});

describe("codeatlas-ui lint: ui-guard.config.json", () => {
	const lintIn = (files: Record<string, string>, ...args: string[]) => {
		const dir = tmpDir("ca-guard-cli-");
		for (const [p, c] of Object.entries(files)) {
			mkdirSync(dirname(join(dir, p)), { recursive: true });
			writeFileSync(join(dir, p), c);
		}
		const r = Bun.spawnSync(["bun", bin, "lint", ...args], { cwd: dir });
		return { code: r.exitCode, out: r.stdout.toString(), err: r.stderr.toString() };
	};

	it("reads forbiddenTerms (#1156)", () => {
		const r = lintIn(
			{
				"ui-guard.config.json": JSON.stringify({
					allow: [],
					forbiddenTerms: [{ term: "Cliente", use: "Contato" }],
				}),
				"src/a.svelte": "<h1>Lista</h1>\n<p>Novo cliente</p>\n",
			},
			"--rules",
			"forbidden-term"
		);
		expect(r.code).toBe(1);
		expect(r.out).toContain("src/a.svelte:2 forbidden-term");
		expect(r.out).toContain('"Contato"');
	});

	it("a malformed forbiddenTerms entry exits 2 and names it", () => {
		const r = lintIn({
			"ui-guard.config.json": JSON.stringify({ forbiddenTerms: ["Cliente", { word: "x" }] }),
			"src/a.svelte": "<p>{m.x}</p>\n",
		});
		expect(r.code).toBe(2);
		expect(r.err).toContain("forbiddenTerms[1]");
	});

	it("reads reloadRoutes (#1155)", () => {
		const src = 'export const out = () => {\n  location.href = "/logout";\n};\n';
		const files = { "src/lib/auth.ts": src };
		const config = { "ui-guard.config.json": JSON.stringify({ reloadRoutes: ["/logout"] }) };
		const bare = lintIn(files, "--rules", "hard-navigation");
		expect(bare.code).toBe(1);
		expect(bare.out).toContain("src/lib/auth.ts:2 hard-navigation");
		expect(lintIn({ ...files, ...config }, "--rules", "hard-navigation").code).toBe(0);
	});

	it("takes the id check prints for a rule, and reports it by its guard name (#2013)", () => {
		const r = lintIn({
			"src/a.svelte": "<h1>{m.x}</h1>\n<style>\n  h1 { color: #ff0000; }\n</style>\n",
			"ui-guard.config.json": JSON.stringify({ rules: { "literal-color": "off" } }),
		});
		expect(r.code).toBe(0);
		expect(r.out).toContain("off: hex (rules in ui-guard.config.json)");
	});

	it("turns a rule off for the whole app and says so (#1888)", () => {
		const files = {
			"src/a.svelte": "<h1>Clientes</h1>\n<style>\n  h1 { color: #ff0000; }\n</style>\n",
		};
		const bare = lintIn(files);
		expect(bare.out).toContain("src/a.svelte:1 i18n-literal");
		const off = lintIn({
			...files,
			"ui-guard.config.json": JSON.stringify({ rules: { "i18n-literal": "off" } }),
		});
		expect(off.out).not.toContain("src/a.svelte:1 i18n-literal");
		expect(off.out).toContain("src/a.svelte:3 hex");
		expect(off.out).toContain("off: i18n-literal (rules in ui-guard.config.json)");
		expect(off.code).toBe(1);
	});

	it("a rules entry with an unknown rule or level exits 2 and names it (#1888)", () => {
		const src = { "src/a.svelte": "<p>{m.x}</p>\n" };
		const typo = lintIn({
			...src,
			"ui-guard.config.json": JSON.stringify({ rules: { i18n: "off" } }),
		});
		expect(typo.code).toBe(2);
		expect(typo.err).toContain('rules["i18n"]');
		const level = lintIn({
			...src,
			"ui-guard.config.json": JSON.stringify({ rules: { hex: "warn" } }),
		});
		expect(level.code).toBe(2);
		expect(level.err).toContain('rules["hex"] must be "off"');
	});

	it("a reloadRoutes entry that is not a path exits 2 (#1155)", () => {
		const r = lintIn({
			"ui-guard.config.json": JSON.stringify({ reloadRoutes: ["/logout", "logout"] }),
			"src/a.svelte": "<p>{m.x}</p>\n",
		});
		expect(r.code).toBe(2);
		expect(r.err).toContain("reloadRoutes[1]");
	});
});

describe("codeatlas-ui lint: glass rules (#1227)", () => {
	const glass = (file: string, src: string) =>
		guardSource(file, src, { rules: ["glass-border", "inline-backdrop"] as never }).map(
			(v) => `${v.rule}:${v.line}`
		);

	it("glass-border: a glass edge drawn as a border, in markup and in CSS", () => {
		expect(
			glass(
				"src/a.svelte",
				'<p>x</p>\n<div class="border border-[var(--glass-border)] bg-[var(--glass-bg)]"></div>\n'
			)
		).toEqual(["glass-border:2"]);
		expect(
			glass("src/a.css", ".panel {\n  border: 1px solid var(--ca-glass-border);\n}\n")
		).toEqual(["glass-border:2"]);
		// The recipe: the edge as an inset shadow.
		expect(
			glass("src/a.css", ".panel { box-shadow: inset 0 0 0 1px var(--ca-glass-border); }\n")
		).toEqual([]);
	});

	it("inline-backdrop: a literal backdrop-filter, not the data-ca-blur roles", () => {
		expect(glass("src/a.svelte", '<div style="backdrop-filter: blur(24px)"></div>\n')).toEqual([
			"inline-backdrop:1",
		]);
		expect(glass("src/a.css", ".bar {\n  -webkit-backdrop-filter: blur(8px);\n}\n")).toEqual([
			"inline-backdrop:2",
		]);
		expect(glass("src/a.svelte", '<div data-ca-blur="regular"></div>\n')).toEqual([]);
	});

	it("exits 1 on the fixture, 0 once fixed, and an allowed file is reported, not counted", () => {
		const dir = tmpDir("ca-guard-glass-");
		mkdirSync(join(dir, "src"), { recursive: true });
		const file = join(dir, "src/a.svelte");
		writeFileSync(file, '<div class="border border-[var(--glass-border)]"></div>\n');
		const log: string[] = [];
		const only = ["glass-border", "inline-backdrop"] as never;
		expect(runGuard(["src"], { cwd: dir, log: (l) => log.push(l), rules: only })).toBe(1);
		expect(log.join("\n")).toContain("src/a.svelte:1 glass-border");
		const allowed: string[] = [];
		expect(
			runGuard(["src"], {
				cwd: dir,
				log: (l) => allowed.push(l),
				rules: only,
				allow: ["src/a.svelte"],
			})
		).toBe(0);
		expect(allowed.join("\n")).toContain("allowed: src/a.svelte:1 glass-border");
		writeFileSync(file, '<div data-ca-blur="regular"></div>\n');
		expect(runGuard(["src"], { cwd: dir, log: () => {}, rules: only })).toBe(0);
	});

	it("lists the rules", () => {
		expect(GUARD_RULES).toContain("glass-border");
		expect(GUARD_RULES).toContain("inline-backdrop");
	});
});

// #1084: a minimum height of "a screen minus the bars" reserves empty space below short content (a tab with
// one line left 490px of blank page on a phone). A full-height frame (shell, login) is fine.
describe("ui guard: screen-floor (#1084)", () => {
	const floor = (src: string) =>
		guardSource("app.css", src, { rules: ["screen-floor"] }).map((v) => `${v.rule}:${v.line}`);
	it("flags a minimum of a screen minus something, or a fraction of a screen", () => {
		const src = [
			".a { min-block-size: calc(100dvh - var(--bar-h)); }",
			".b { min-height: calc(var(--ca-vh) - var(--ca-shell-inset-top)); }",
			".c { min-height: 60vh; }",
			".d { min-block-size: calc(var(--ca-app-h) - 64px); }",
		].join("\n");
		expect(floor(src)).toEqual([1, 2, 3, 4].map((l) => `screen-floor:${l}`));
	});
	it("leaves a full-height frame, a fixed height and a literal --ca-vh offset (vh-offset owns it)", () => {
		const src = [
			".shell { min-height: var(--ca-vh); }",
			".login { min-block-size: var(--ca-vh-min); }",
			".hero { height: calc(var(--ca-vh) - var(--bar)); }",
			".x { min-height: calc(var(--ca-vh) - 4rem); }",
			".y { min-height: 12rem; }",
		].join("\n");
		expect(floor(src)).toEqual([]);
	});
	it("names the rule in the message", () => {
		const v = guardSource("A.svelte", "<style>\n.tab { min-height: 70svh; }\n</style>", {
			rules: ["screen-floor"],
		});
		expect(v[0]?.message).toMatch(/#1084/);
	});
});

// #1347: a screen-high box that hides what does not fit cuts content at 200% zoom, with large text or a phone
// turned sideways; a composed screen uses a minimum and grows instead.
describe("ui guard: clip-to-screen (#1347)", () => {
	const clip = (src: string) =>
		guardSource("app.css", src, { rules: ["clip-to-screen"] }).map((v) => `${v.rule}:${v.line}`);
	it("flags a screen height that hides its overflow", () => {
		const src = [
			".a { height: var(--ca-vh); overflow: hidden; }",
			".b { block-size: 100dvh; overflow-y: clip; }",
			".c { height: calc(var(--ca-vh-min) - var(--bar)); overflow: hidden; }",
			".d { max-height: 90svh; overflow: hidden; }",
		].join("\n");
		expect(clip(src)).toEqual([1, 2, 3, 4].map((l) => `clip-to-screen:${l}`));
	});
	it("leaves a scroller, a minimum, a fixed height and a non-screen box", () => {
		const src = [
			".shell { height: var(--ca-vh); overflow: auto; }",
			".screen { min-block-size: var(--ca-vh-min); overflow: hidden; }",
			".thumb { height: 12rem; overflow: hidden; }",
			".app { height: var(--ca-vh); }",
		].join("\n");
		expect(clip(src)).toEqual([]);
	});
	it("names the rule in the message", () => {
		const v = guardSource(
			"A.svelte",
			"<style>\n.hero { height: var(--ca-vh); overflow: hidden; }\n</style>",
			{
				rules: ["clip-to-screen"],
			}
		);
		expect(v[0]?.message).toMatch(/#1347/);
	});
});

// #1003 R12: motion is short and names what moves. `transition: all` animates every property a later rule
// changes (layout included); over 300ms a UI response feels slow.
describe("ui guard: motion (#1003)", () => {
	const motion = (src: string) =>
		guardSource("app.css", src, { rules: ["motion"] }).map((v) => `${v.rule}:${v.line}`);
	it("flags transition: all and a UI transition or animation over 300ms", () => {
		const src = [
			".a { transition: all 0.2s ease; }",
			".b { transition-property: all; }",
			".c { transition: opacity 450ms ease-out; }",
			".d { animation: spin 0.8s linear; }",
			".e { transition-duration: 1s; }",
		].join("\n");
		expect(motion(src)).toEqual([1, 2, 3, 4, 5].map((l) => `motion:${l}`));
	});
	it("leaves named short transitions, tokens and endless loaders", () => {
		const src = [
			".a { transition: opacity 150ms ease-out, transform 200ms ease-out; }",
			".b { transition: background var(--ca-duration-base) var(--ca-ease-standard); }",
			".c { animation: spin 1s linear infinite; }",
			".d { transition-duration: 300ms; }",
		].join("\n");
		expect(motion(src)).toEqual([]);
	});
	it("names the rule in the message", () => {
		const v = guardSource("A.svelte", "<style>\n.x { transition: all 1s; }\n</style>", {
			rules: ["motion"],
		});
		expect(v[0]?.message).toMatch(/#1003/);
	});
});

// #829 (ADR 0003): text and its background come from one guaranteed pair. Mixing tokens of two pairs
// (brand text on the brand fill, primary text on the raw seed) is a combination nothing measures.
describe("ui guard: mixed-pair (#829)", () => {
	const mixed = (src: string) =>
		guardSource("app.css", src, { rules: ["mixed-pair"] }).map((v) => `${v.rule}:${v.line}`);
	it("flags text and background from different pairs, and the raw seed behind text", () => {
		const src = [
			".a { color: var(--ca-brand-text); background: var(--ca-brand-fill); }",
			".b { background-color: var(--ca-brand-main); color: var(--ca-text-primary); }",
			".c { color: var(--ca-brand-contrast); background: var(--ca-surface-raised); }",
			".d { color: var(--ca-text-primary); background: var(--ca-semantic-success-fill); }",
		].join("\n");
		expect(mixed(src)).toEqual([1, 2, 3, 4].map((l) => `mixed-pair:${l}`));
	});
	it("leaves registered pairs, one side alone and app tokens", () => {
		const src = [
			".a { color: var(--ca-brand-contrast); background: var(--ca-brand-fill); }",
			".b { color: var(--ca-text-secondary); background: var(--ca-surface-base); }",
			".c { color: var(--ca-semantic-error-fg); background-color: var(--ca-semantic-error-muted); }",
			".d { color: var(--ca-text-primary); }",
			".e { color: var(--acme-ink); background: var(--acme-paper); }",
			".f { color: var(--ca-text-primary); background: var(--ca-action-selected); }",
		].join("\n");
		expect(mixed(src)).toEqual([]);
	});
	it("names the pair to use", () => {
		const v = guardSource(
			"A.svelte",
			"<style>\n.x { color: var(--ca-brand-text); background: var(--ca-brand-fill); }\n</style>",
			{
				rules: ["mixed-pair"],
			}
		);
		expect(v[0]?.message).toMatch(/--ca-brand-contrast/);
		expect(v[0]?.message).toMatch(/#829/);
	});
});

// #1464 (#1229 §3.1 and §3.5): an edge is named by intent, the focus ring is the core's, and a state is
// a tonal layer. The three rules read the app's CSS; a `ca-ui-workaround` marker excuses one line.
describe("ui guard: edges by intent (#1464)", () => {
	const lint = (file: string, src: string, rule: "own-edge" | "outline-none" | "edge-state") =>
		guardSource(file, src, { rules: [rule] }).map((v) => `${v.rule}:${v.line}`);

	it("own-edge: an edge that reads the raw --ca-outline-* scale", () => {
		const src = [
			".a { border: 1px solid var(--ca-outline-subtle); }",
			".b { outline-color: var(--ca-outline-control); }",
			".c { box-shadow: inset 0 0 0 1px var(--ca-outline-strong); }",
			".d { border-bottom: var(--ca-border-width) solid var(--ca-outline-default); }",
		].join("\n");
		expect(lint("app.css", src, "own-edge")).toEqual([1, 2, 3, 4].map((l) => `own-edge:${l}`));
	});
	it("own-edge: leaves the intent tokens, other tokens and non-edge properties", () => {
		const src = [
			".a { border: 1px solid var(--ca-edge-separator); }",
			".b { outline-color: var(--ca-edge-boundary); }",
			".c { background: var(--ca-outline-subtle); }",
			".d { border: 1px solid var(--acme-line); }",
			"/* border: 1px solid var(--ca-outline-subtle) */",
		].join("\n");
		expect(lint("app.css", src, "own-edge")).toEqual([]);
	});
	it("own-edge names the intents", () => {
		const v = guardSource(
			"A.svelte",
			"<style>\n.x { border: 1px solid var(--ca-outline-control); }\n</style>",
			{
				rules: ["own-edge"],
			}
		);
		expect(v[0]?.line).toBe(2);
		expect(v[0]?.message).toMatch(/--ca-edge-boundary/);
		expect(v[0]?.message).toMatch(/--ca-edge-separator/);
	});

	it("outline-none: a ring removed", () => {
		const src = [
			".a:focus-visible { outline: none; }",
			".b { outline: 0; }",
			".c:focus { outline-style: none; }",
		].join("\n");
		expect(lint("app.css", src, "outline-none")).toEqual([1, 2, 3].map((l) => `outline-none:${l}`));
	});
	it("outline-none: leaves the pointer-only reset, a script-focused container and a ring that moves", () => {
		const src = [
			".a:focus:not(:focus-visible) { outline: none; }",
			'[tabindex="-1"]:focus { outline: none; }',
			".c:focus-visible { outline-offset: -2px; }",
			".d { outline: 2px solid var(--ca-focus-ring); }",
			".e { outline: none; } /* ca-ui-workaround(pending: legacy widget) */",
		].join("\n");
		expect(lint("app.css", src, "outline-none")).toEqual([]);
	});

	it("edge-state: :hover and :active that change an edge", () => {
		const src = [
			".a:hover { border-color: red; }",
			".b:active { outline: 2px solid red; }",
			".c:hover:not(:disabled) { border-bottom-width: 2px; }",
			".d:hover { border: 0; }",
		].join("\n");
		expect(lint("app.css", src, "edge-state")).toEqual([1, 2, 3, 4].map((l) => `edge-state:${l}`));
	});
	it("edge-state: leaves a tonal state, a radius and a rule without the state", () => {
		const src = [
			".a:hover { background: var(--ca-action-hover); }",
			".b:hover { border-radius: 8px; }",
			".c { border-color: red; }",
			".d:focus-visible { outline-offset: 2px; }",
		].join("\n");
		expect(lint("app.css", src, "edge-state")).toEqual([]);
	});

	it("the three rules are in the default set", () => {
		for (const rule of ["own-edge", "outline-none", "edge-state"] as const)
			expect(GUARD_RULES).toContain(rule);
		expect(guardSource("app.css", ".a:hover { border-color: red; }").map((v) => v.rule)).toContain(
			"edge-state"
		);
	});
});

// #1897: a raw form control in an app's template keeps the theme, the field variants, the focus ring and the
// sizes out. One finding per element, naming the kit component that replaces it.
describe("ui guard: native-control (#1897)", () => {
	const native = (file: string, src: string) =>
		guardSource(file, src, { rules: ["native-control"] });

	const CASES: [markup: string, names: string[]][] = [
		["<select><option>a</option></select>", ["Select", "Combobox"]],
		['<input type="time" />', ["TimeField", "TimePicker"]],
		['<input type="date" />', ["DateField", "DatePicker"]],
		['<input type="datetime-local" />', ["DateField", "TimeField"]],
		['<input type="month" />', ["MonthPicker"]],
		['<input type="week" />', ["DatePicker"]],
		['<input type="number" min="0" />', ["NumberField"]],
		['<input type="range" />', ["SliderField"]],
		['<input type="checkbox" />', ["Checkbox", "Switch"]],
		['<input type="radio" name="a" />', ["RadioGroup"]],
		['<input type="color" />', ["ColorField"]],
	];

	for (const [markup, names] of CASES)
		it(`${markup} is one finding that names ${names.join(" and ")}`, () => {
			const v = native("A.svelte", `<div>\n\t${markup}\n</div>`);
			expect(v.map((x) => `${x.rule}:${x.line}`)).toEqual(["native-control:2"]);
			for (const name of names) expect(v[0]?.message).toContain(name);
			expect(v[0]?.column).toBe(2);
		});

	it("reports a <button> nothing styles, and leaves one the app draws (#2240)", () => {
		const v = native("A.svelte", '<button type="button" onclick={save}>Save</button>');
		expect(v).toHaveLength(1);
		expect(v[0]?.message).toContain("Button");
		for (const drawn of [
			'<button class="tile" onclick={open}>Open</button>',
			"<button class:on onclick={open}>Open</button>",
			"<button {...props}>Open</button>",
			"<button>Open</button>\n<style>\n.row button { border: 0; }\n</style>",
		])
			expect(native("A.svelte", drawn), drawn).toEqual([]);
	});

	it("reports every element, in nested blocks and with a case-insensitive type", () => {
		const src = [
			"{#each rows as r}",
			'\t<input TYPE="Checkbox" bind:checked={r.on} />',
			"{/each}",
			"{#if open}",
			"\t<select bind:value={v}></select>",
			"{/if}",
			'<input type="number" />',
		].join("\n");
		expect(native("A.svelte", src).map((v) => v.line)).toEqual([2, 5, 7]);
	});

	it("leaves a text input, a kit component, a dynamic type and an input with no type", () => {
		const src = [
			'<input type="text" />',
			"<input />",
			'<input type="email" bind:value={e} />',
			"<input type={kind} />",
			'<input type="file" />',
			'<input type="search" />',
			"<Select options={o} />",
			'<NumberField label="n" />',
			"<Checkbox />",
		].join("\n");
		expect(native("A.svelte", src)).toEqual([]);
	});

	it("a ca-ui-workaround marker on the line or the line above excuses the element", () => {
		const src = [
			'<input type="time" /> <!-- ca-ui-workaround(#12) -->',
			"<!-- ca-ui-workaround(pending: no kit time zone picker) -->",
			"<select></select>",
			'<input type="range" />',
		].join("\n");
		expect(native("A.svelte", src).map((v) => v.line)).toEqual([4]);
	});

	it("reads only a .svelte template: not a script string, a comment, a style block or other files", () => {
		const src = [
			"<script>",
			"  const html = `<select></select>`;",
			"</script>",
			"<!-- <select></select> -->",
			"<style>select { color: var(--ca-text-primary); }</style>",
		].join("\n");
		expect(native("A.svelte", src)).toEqual([]);
		expect(native("a.astro", "<select></select>")).toEqual([]);
		expect(native("a.ts", "<select></select>")).toEqual([]);
	});

	it("a file that does not parse is the compiler's to report, not a crash", () => {
		expect(native("A.svelte", "<select")).toEqual([]);
	});

	it("the kit's own sources report none, wherever the command runs", () => {
		const src = '<input type="checkbox" />\n<select></select>';
		expect(native("packages/ui/src/lib/components/Checkbox/Checkbox.svelte", src)).toEqual([]);
		expect(native("src/lib/components/Checkbox/Checkbox.svelte", src)).toHaveLength(2);
		expect(
			guardSource("src/lib/x/X.svelte", src, { kit: true, rules: ["native-control"] })
		).toEqual([]);
	});

	it("every real component of the kit is clean", { timeout: 30_000 }, () => {
		const root = join(import.meta.dir, "../../src/lib");
		const files = [...new Bun.Glob("**/*.svelte").scanSync({ cwd: root })];
		expect(files.length).toBeGreaterThan(100);
		const sources = files.map((f) => [f, readFileSync(join(root, f), "utf8")] as const);
		const found = sources.flatMap(([f, src]) =>
			native(join("packages/ui/src/lib", f), src).map((v) => v.file)
		);
		expect(found).toEqual([]);
		// ...and the kit does hold native controls, so the exclusion is what keeps it clean.
		const raw = sources
			.filter(([, src]) => /<select|<input/.test(src))
			.flatMap(([f, src]) => native(f, src));
		expect(raw.length).toBeGreaterThan(0);
	});

	it("runGuard run from the kit's package skips its sources, and counts an app's", () => {
		const kit = tmpDir("ca-guard-kit-");
		writeFileSync(join(kit, "package.json"), '{"name":"@codeatlasdev/ui"}');
		mkdirSync(join(kit, "src/lib"), { recursive: true });
		writeFileSync(join(kit, "src/lib/A.svelte"), "<select></select>");
		expect(runGuard(["src"], { cwd: kit, log: () => {}, rules: ["native-control"] })).toBe(0);

		const app = tmpDir("ca-guard-app-");
		writeFileSync(join(app, "package.json"), '{"name":"shop"}');
		mkdirSync(join(app, "src"), { recursive: true });
		writeFileSync(join(app, "src/A.svelte"), "<select></select>");
		const lines: string[] = [];
		expect(
			runGuard(["src"], { cwd: app, log: (l) => lines.push(l), rules: ["native-control"] })
		).toBe(1);
		expect(lines[0]).toMatch(/^src\/A\.svelte:1 native-control .*Select/);
	});

	it("is in the default set and in `lint --rules`", () => {
		expect(GUARD_RULES).toContain("native-control");
		expect(guardSource("A.svelte", "<select></select>").map((v) => v.rule)).toContain(
			"native-control"
		);
	});
});
