import { describe, expect, it, mock } from "bun:test";
import {
	indexNow,
	type MerchantProduct,
	merchantFeed,
	sitemap,
	sitemapIndex,
} from "../../src/lib/seo/feeds.js";

const urls = (n: number) => Array.from({ length: n }, (_, i) => ({ loc: `https://x.test/p/${i}` }));
const count = (xml: string, tag: string) => xml.split(`<${tag}>`).length - 1;

describe("sitemap (split)", () => {
	it("keeps up to 50,000 URLs in one file named after the sitemap", () => {
		const files = sitemap(urls(50_000), { name: "sitemap-products", site: "https://x.test" });
		expect(files).toHaveLength(1);
		expect(files[0]?.file).toBe("sitemap-products.xml");
		expect(files[0]?.loc).toBe("https://x.test/sitemap-products.xml");
		expect(count(files[0]?.xml ?? "", "url")).toBe(50_000);
	});

	it("splits above 50,000 URLs into numbered files that cover every URL once", () => {
		const files = sitemap(urls(50_001), { name: "sitemap-products", site: "https://x.test" });
		expect(files.map((f) => f.file)).toEqual(["sitemap-products-1.xml", "sitemap-products-2.xml"]);
		expect(files.map((f) => count(f.xml, "url"))).toEqual([50_000, 1]);
		expect(files[1]?.xml).toContain("<loc>https://x.test/p/50000</loc>");
	});

	it("honours a lower limit and reports the newest lastmod of each file", () => {
		const files = sitemap(
			[
				{ loc: "https://x.test/a", lastmod: "2026-01-01" },
				{ loc: "https://x.test/b", lastmod: new Date("2026-03-01T00:00:00Z") },
				{ loc: "https://x.test/c", lastmod: "2026-02-01" },
			],
			{ name: "s", site: "https://x.test", limit: 2 }
		);
		expect(files).toHaveLength(2);
		expect(files[0]?.lastmod).toBe("2026-03-01T00:00:00.000Z");
		expect(files[1]?.lastmod).toBe("2026-02-01");
	});

	it("returns one empty file for no entries and rejects a limit above the protocol's", () => {
		expect(sitemap([], { name: "s", site: "https://x.test" })).toHaveLength(1);
		expect(() => sitemap([], { name: "s", site: "https://x.test", limit: 50_001 })).toThrow(
			/50,000/
		);
	});
});

describe("sitemapIndex", () => {
	it("lists every segmented sitemap, escaped, with lastmod", () => {
		const files = [
			...sitemap(urls(3), { name: "sitemap-pages", site: "https://x.test" }),
			...sitemap(urls(50_001), { name: "sitemap-products", site: "https://x.test" }),
		];
		const xml = sitemapIndex(files);
		expect(xml).toContain('<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
		for (const f of ["sitemap-pages", "sitemap-products-1", "sitemap-products-2"])
			expect(xml).toContain(`<loc>https://x.test/${f}.xml</loc>`);
		expect(count(xml, "sitemap")).toBe(3);
		expect(sitemapIndex([{ loc: "https://x.test/a?b=1&c=2", lastmod: "2026-01-01" }])).toContain(
			"<loc>https://x.test/a?b=1&amp;c=2</loc>\n    <lastmod>2026-01-01</lastmod>"
		);
	});

	it("rejects more than 50,000 sitemaps", () => {
		expect(() =>
			sitemapIndex(Array.from({ length: 50_001 }, (_, i) => ({ loc: `https://x.test/${i}.xml` })))
		).toThrow(/50,000/);
	});
});

const product: MerchantProduct = {
	id: "SKU-1",
	title: "Camiseta <básica> & lisa",
	description: "Algodão 100%.",
	link: "https://x.test/p/sku-1",
	imageLink: "https://x.test/i/sku-1.jpg",
	availability: "in_stock",
	price: { amount: 79.9, currency: "BRL" },
	brand: "Acme",
	gtin: "7891234567895",
};
const feed = (p: Partial<MerchantProduct> = {}) =>
	merchantFeed([{ ...product, ...p }], {
		title: "Acme",
		link: "https://x.test/",
		description: "Catálogo",
	});

describe("merchantFeed", () => {
	it("emits an RSS 2.0 channel with the g: namespace and the required attributes", () => {
		const xml = feed();
		expect(xml).toContain('<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">');
		expect(xml).toContain("<title>Acme</title>");
		expect(xml).toContain("<g:id>SKU-1</g:id>");
		expect(xml).toContain("<g:title>Camiseta &lt;básica&gt; &amp; lisa</g:title>");
		expect(xml).toContain("<g:link>https://x.test/p/sku-1</g:link>");
		expect(xml).toContain("<g:image_link>https://x.test/i/sku-1.jpg</g:image_link>");
		expect(xml).toContain("<g:availability>in_stock</g:availability>");
		expect(xml).toContain("<g:price>79.90 BRL</g:price>");
		expect(xml).toContain("<g:condition>new</g:condition>");
		expect(xml).toContain("<g:gtin>7891234567895</g:gtin>");
		expect(xml).not.toContain("identifier_exists");
	});

	it("emits the optional attributes, in order, and skips the unset ones", () => {
		const xml = feed({
			salePrice: { amount: 59.9, currency: "BRL" },
			additionalImageLinks: ["https://x.test/i/2.jpg", "https://x.test/i/3.jpg"],
			googleProductCategory: "Apparel & Accessories > Clothing",
			productType: "Roupas > Camisetas",
			itemGroupId: "G-1",
			color: "Preto",
			size: "M",
			condition: "refurbished",
			mpn: "ABC-1",
		});
		expect(xml).toContain("<g:sale_price>59.90 BRL</g:sale_price>");
		expect(xml).toContain(
			"<g:additional_image_link>https://x.test/i/3.jpg</g:additional_image_link>"
		);
		expect(xml).toContain(
			"<g:google_product_category>Apparel &amp; Accessories &gt; Clothing</g:google_product_category>"
		);
		expect(xml).toContain("<g:item_group_id>G-1</g:item_group_id>");
		expect(xml).toContain("<g:condition>refurbished</g:condition>");
		expect(xml).toContain("<g:mpn>ABC-1</g:mpn>");
		expect(xml).not.toContain("<g:gender>");
	});

	it("declares identifier_exists=no when there is neither gtin nor mpn", () => {
		expect(feed({ gtin: undefined })).toContain("<g:identifier_exists>no</g:identifier_exists>");
	});

	it.each([
		["a missing id", { id: "" }, /id/],
		["an id above 50 characters", { id: "x".repeat(51) }, /id/],
		["a title above 150 characters", { title: "x".repeat(151) }, /title/],
		["an empty description", { description: "" }, /description/],
		["a relative link", { link: "/p/sku-1" }, /link/],
		["a non-http image", { imageLink: "ftp://x.test/i.jpg" }, /image_link/],
		["an unknown availability", { availability: "soon" as never }, /availability/],
		["an unknown condition", { condition: "broken" as never }, /condition/],
		["a negative price", { price: { amount: -1, currency: "BRL" } }, /price/],
		["a currency that is not ISO 4217", { price: { amount: 1, currency: "reais" } }, /currency/],
		["a sale price above the price", { salePrice: { amount: 99, currency: "BRL" } }, /sale_price/],
		["a gtin that is not 8, 12, 13 or 14 digits", { gtin: "123" }, /gtin/],
		["a gtin with a wrong check digit", { gtin: "7891234567890" }, /gtin/],
		[
			"more than 10 additional images",
			{ additionalImageLinks: Array(11).fill("https://x.test/a.jpg") },
			/additional_image_link/,
		],
	] as [string, Partial<MerchantProduct>, RegExp][])("rejects %s", (_n, patch, re) => {
		expect(() => feed(patch)).toThrow(re);
	});

	it("names the offending product in the error", () => {
		expect(() => feed({ id: "SKU-9", link: "nope" })).toThrow(/SKU-9/);
	});

	it("rejects duplicate ids", () => {
		expect(() =>
			merchantFeed([product, product], { title: "a", link: "https://x.test/", description: "d" })
		).toThrow(/duplicate/i);
	});

	it("strips characters XML 1.0 cannot carry", () => {
		expect(feed({ description: "a\u0000b\u000bc" })).toContain(
			"<g:description>abc</g:description>"
		);
	});
});

describe("indexNow", () => {
	const key = "k".repeat(16); // a fixture, not a credential: no literal that reads as one (gitleaks)
	const config = { host: "x.test", key };
	const ok = () => mock(async (_u: string, _i: RequestInit) => new Response(null, { status: 200 }));

	it("posts the URL list as JSON with the key and its location", async () => {
		const fetch = ok();
		const r = await indexNow({ ...config, fetch }, ["https://x.test/a", "https://x.test/b"]);
		expect(r).toEqual({ submitted: 2, requests: 1, ok: true, status: 200 });
		const [url, init] = fetch.mock.calls[0] as [string, RequestInit];
		expect(url).toBe("https://api.indexnow.org/IndexNow");
		expect(init.method).toBe("POST");
		expect(new Headers(init.headers).get("content-type")).toBe("application/json; charset=utf-8");
		expect(JSON.parse(init.body as string)).toEqual({
			host: "x.test",
			key,
			keyLocation: `https://x.test/${key}.txt`,
			urlList: ["https://x.test/a", "https://x.test/b"],
		});
	});

	it("sends batches of at most 10,000 URLs and reports the first failure", async () => {
		const fetch = mock(async (_u: string, _i: RequestInit) =>
			fetch.mock.calls.length === 2
				? new Response(null, { status: 429 })
				: new Response(null, { status: 200 })
		);
		const list = Array.from({ length: 20_001 }, (_, i) => `https://x.test/${i}`);
		const r = await indexNow({ ...config, fetch }, list);
		expect(fetch).toHaveBeenCalledTimes(3);
		expect(r).toEqual({ submitted: 20_001, requests: 3, ok: false, status: 429 });
	});

	it("does not call the network for an empty list", async () => {
		const fetch = ok();
		expect(await indexNow({ ...config, fetch }, [])).toEqual({
			submitted: 0,
			requests: 0,
			ok: true,
			status: 200,
		});
		expect(fetch).not.toHaveBeenCalled();
	});

	it("rejects URLs of another host, malformed keys and relative URLs before sending", async () => {
		const fetch = ok();
		await expect(indexNow({ ...config, fetch }, ["https://other.test/a"])).rejects.toThrow(/host/);
		await expect(indexNow({ ...config, fetch }, ["/a"])).rejects.toThrow(/absolute/);
		await expect(
			indexNow({ host: "x.test", key: "short", fetch }, ["https://x.test/a"])
		).rejects.toThrow(/key/);
		expect(fetch).not.toHaveBeenCalled();
	});
});
