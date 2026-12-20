import { describe, expect, it } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { caAeo } from "../../src/lib/integrations/astro/index.js";
import {
	type AeoLlmsInput,
	aeoHandle,
	llmsFiles,
	markdownTwinHref,
	withMarkdownAlternate,
} from "../../src/lib/seo/aeo.js";
import { seoHead, seoTags } from "../../src/lib/seo/tags.js";

const llms: AeoLlmsInput = {
	title: "Acme",
	summary: "A store.",
	site: "https://acme.test",
	sections: [
		{
			slug: "produtos",
			heading: "Produtos",
			summary: "Catalog.",
			links: [{ title: "Camiseta", href: "https://acme.test/p/camiseta", description: "Algodão" }],
		},
		{
			slug: "blog/guias",
			heading: "Guias",
			links: [{ title: "Tamanhos", href: "/guias/tamanhos" }],
		},
	],
};

describe("llmsFiles", () => {
	it("gives the site and every section its own llms.txt", () => {
		const files = llmsFiles(llms);
		expect(Object.keys(files).sort()).toEqual([
			"/blog/guias/llms.txt",
			"/llms.txt",
			"/produtos/llms.txt",
		]);
		expect(files["/llms.txt"]).toBe(
			"# Acme\n\n> A store.\n\n## Sections\n\n- [Produtos](https://acme.test/produtos/llms.txt): Catalog.\n- [Guias](https://acme.test/blog/guias/llms.txt)\n"
		);
		expect(files["/produtos/llms.txt"]).toBe(
			"# Acme\n\n> Catalog.\n\n## Produtos\n\n- [Camiseta](https://acme.test/p/camiseta): Algodão\n"
		);
		// No section summary: falls back to the site's.
		expect(files["/blog/guias/llms.txt"]).toContain("> A store.");
	});

	it("rejects slugs that are not a clean path and duplicates", () => {
		const one = (slug: string): AeoLlmsInput => ({
			...llms,
			sections: [{ slug, heading: "x", links: [] }],
		});
		for (const bad of ["", "/a", "a/", "a//b", "../a", "a b", "a?b"])
			expect(() => llmsFiles(one(bad))).toThrow(/slug/);
		expect(() =>
			llmsFiles({ ...llms, sections: [one("a").sections[0]!, one("a").sections[0]!] })
		).toThrow(/duplicate/i);
	});
});

describe("markdown twin", () => {
	it("maps a page path to its .md twin", () => {
		expect(markdownTwinHref("/")).toBe("/index.md");
		expect(markdownTwinHref("/produtos/")).toBe("/produtos.md");
		expect(markdownTwinHref("/produtos")).toBe("/produtos.md");
		expect(markdownTwinHref("/a/b/")).toBe("/a/b.md");
	});

	it("adds <link rel=alternate type=text/markdown> once, before </head>", () => {
		const html = "<html><head><title>x</title></head><body></body></html>";
		const out = withMarkdownAlternate(html, "/x.md");
		expect(out).toBe(
			'<html><head><title>x</title><link rel="alternate" type="text/markdown" href="/x.md"></head><body></body></html>'
		);
		expect(withMarkdownAlternate(out, "/x.md")).toBe(out);
		expect(withMarkdownAlternate("<p>fragment</p>", "/x.md")).toBe("<p>fragment</p>");
	});

	it("seoTags and seoHead emit the alternate for the page's markdown twin", () => {
		const r = seoTags({ title: "t", canonical: "https://acme.test/p/", markdown: "/p.md" });
		expect(r.tags.find((t) => t.attrs.type === "text/markdown")).toEqual({
			tag: "link",
			attrs: { rel: "alternate", type: "text/markdown", href: "/p.md" },
		});
		expect(seoHead({ title: "t", markdown: "/p.md" })).toContain(
			'<link rel="alternate" type="text/markdown" href="/p.md">'
		);
		expect(seoHead({ title: "t" })).not.toContain("text/markdown");
	});
});

describe("aeoHandle", () => {
	const handle = aeoHandle({ llms, twins: { "/produtos": "# Produtos", "/": "# Home" } });
	const ctx = (path: string, headers: Record<string, string> = {}) => {
		const url = new URL(`https://acme.test${path}`);
		return { request: new Request(url, { headers }), url };
	};
	const page = () =>
		Promise.resolve(
			new Response("<html><head></head><body>hi</body></html>", {
				headers: { "content-type": "text/html" },
			})
		);

	it("answers Accept: text/markdown with the twin, trailing slash or not", async () => {
		for (const path of ["/produtos", "/produtos/"]) {
			const res = await handle(ctx(path, { accept: "text/markdown" }), page);
			expect(res.headers.get("content-type")).toContain("text/markdown");
			expect(await res.text()).toBe("# Produtos");
		}
		expect(await (await handle(ctx("/", { accept: "text/markdown" }), page)).text()).toBe("# Home");
	});

	it("falls through to HTML without Accept, and for a page with no twin", async () => {
		expect(await (await handle(ctx("/produtos"), page)).text()).toContain("hi");
		const res = await handle(ctx("/outra", { accept: "text/markdown" }), page);
		expect(res.headers.get("content-type")).toContain("text/html");
	});

	it("adds the markdown alternate link to HTML pages that have a twin", async () => {
		const withTwin = await (await handle(ctx("/produtos"), page)).text();
		expect(withTwin).toContain('<link rel="alternate" type="text/markdown" href="/produtos.md">');
		const without = await (await handle(ctx("/outra"), page)).text();
		expect(without).not.toContain("text/markdown");
	});

	it("passes non-HTML responses through untouched", async () => {
		const bytes = new Uint8Array([0xff, 0xfe, 0x00, 0x80]);
		const res = await handle(ctx("/produtos"), () =>
			Promise.resolve(new Response(bytes, { headers: { "content-type": "image/png" } }))
		);
		expect(new Uint8Array(await res.arrayBuffer())).toEqual(bytes);
	});

	it("serves the llms.txt of the site and of each section", async () => {
		for (const path of ["/llms.txt", "/produtos/llms.txt"]) {
			const res = await handle(ctx(path), () => Promise.reject(new Error("not reached")));
			expect(res.headers.get("content-type")).toBe("text/plain; charset=utf-8");
			expect(await res.text()).toBe(llmsFiles(llms)[path]!);
		}
	});
});

describe("caAeo", () => {
	type Setup = Parameters<NonNullable<ReturnType<typeof caAeo>["hooks"]["astro:config:setup"]>>[0];
	const setup = (integration: ReturnType<typeof caAeo>) => {
		const middleware: unknown[] = [];
		let plugin: { load: (id: string) => string | null } | undefined;
		(integration.hooks["astro:config:setup"] as (o: unknown) => void)({
			addMiddleware: (m: unknown) => middleware.push(m),
			updateConfig: (c: { vite: { plugins: (typeof plugin)[] } }) => {
				plugin = c.vite.plugins[0];
			},
		} as unknown as Setup);
		return { middleware, plugin };
	};

	it("registers a pre middleware and the data module", () => {
		const { middleware, plugin } = setup(caAeo({ llms, twins: { "/": "# Home" } }));
		expect(middleware).toHaveLength(1);
		expect(middleware[0]).toMatchObject({ order: "pre" });
		const src = plugin?.load("\0virtual:codeatlas-ui/aeo") ?? "";
		expect(src).toContain("export const twins");
		expect(src).toContain("export const llms");
		expect(src).toContain('"slug":"produtos"');
	});

	it("writes llms.txt per section and the .md twins into the build output", async () => {
		const dir = mkdtempSync(join(tmpdir(), "seo16-aeo-"));
		try {
			const integration = caAeo({ llms, twins: { "/produtos": "# Produtos", "/": "# Home" } });
			await (integration.hooks["astro:build:done"] as (o: unknown) => Promise<void>)({
				dir: pathToFileURL(`${dir}/`),
			});
			expect(readFileSync(join(dir, "llms.txt"), "utf8")).toBe(llmsFiles(llms)["/llms.txt"]!);
			expect(readFileSync(join(dir, "blog/guias/llms.txt"), "utf8")).toContain("## Guias");
			expect(readFileSync(join(dir, "produtos.md"), "utf8")).toBe("# Produtos");
			expect(readFileSync(join(dir, "index.md"), "utf8")).toBe("# Home");
			expect(existsSync(join(dir, "outra.md"))).toBe(false);
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	});
});
