// ─── Segmented sitemaps, commerce feed and IndexNow ──────────────────────────
// Plain string builders for prerendered routes or a build script. Kept out of `./seo` (its size
// budget) and out of the root: a catalog site imports `@codeatlasdev/ui/seo/feeds` on its own.
import { escapeHtml } from "../utils/html.js";
import { trimEndRun } from "../utils/trim.js";
import { type SitemapEntry, sitemapXml } from "./sitemap.js";

/** Sitemaps protocol: at most 50,000 `<url>` per file and 50,000 `<sitemap>` per index. */
const LIMIT = 50_000;

// ── sitemap, split ───────────────────────────────────────────────────────────
export interface SitemapOptions {
	/** File name without `.xml`, e.g. `"sitemap-products"`. Numbered (`-1`, `-2`) when the entries are split. */
	name: string;
	/** Origin the files are served from, e.g. `"https://acme.test"`. */
	site: string;
	/** URLs per file. @default 50000 (the protocol's maximum) */
	limit?: number;
}

/** One generated sitemap file: write `xml` as `file`, list `loc` in the index. */
export interface SitemapFile {
	file: string;
	/** Absolute URL of the file. */
	loc: string;
	/** Newest `lastmod` of its entries, when any has one. */
	lastmod?: string;
	xml: string;
}

const iso = (d: string | Date) => (d instanceof Date ? d.toISOString() : d);

/**
 * `sitemapXml` for any number of entries: up to `limit` URLs go in one file (`name.xml`); more are
 * split into `name-1.xml`, `name-2.xml`... Feed every file to `sitemapIndex`.
 */
export function sitemap(entries: SitemapEntry[], o: SitemapOptions): SitemapFile[] {
	const limit = o.limit ?? LIMIT;
	if (!(limit >= 1 && limit <= LIMIT))
		throw new Error(
			`[ca-ui] sitemap: limit must be between 1 and ${LIMIT.toLocaleString("en-US")}`
		);
	const site = trimEndRun(o.site, /\//);
	const parts: SitemapEntry[][] = [];
	for (let i = 0; i < entries.length; i += limit) parts.push(entries.slice(i, i + limit));
	if (!parts.length) parts.push([]);
	return parts.map((part, i) => {
		const file = `${o.name}${parts.length > 1 ? `-${i + 1}` : ""}.xml`;
		const dates = part.flatMap((e) => (e.lastmod ? [iso(e.lastmod)] : []));
		const newest = dates.reduce<string | undefined>(
			(a, d) => (a === undefined || Date.parse(d) > Date.parse(a) ? d : a),
			undefined
		);
		return { file, loc: `${site}/${file}`, lastmod: newest, xml: sitemapXml(part) };
	});
}

/** Builds a `<sitemapindex>` listing segmented sitemaps (the `SitemapFile`s of `sitemap()` fit as they are). */
export function sitemapIndex(sitemaps: { loc: string; lastmod?: string | Date }[]): string {
	if (sitemaps.length > LIMIT)
		throw new Error(
			`[ca-ui] sitemapIndex: ${sitemaps.length} sitemaps exceed the 50,000 limit of one index`
		);
	return [
		'<?xml version="1.0" encoding="UTF-8"?>',
		'<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
		...sitemaps.map((s) =>
			[
				"  <sitemap>",
				`    <loc>${escapeHtml(s.loc)}</loc>`,
				s.lastmod ? `    <lastmod>${escapeHtml(iso(s.lastmod))}</lastmod>` : "",
				"  </sitemap>",
			]
				.filter(Boolean)
				.join("\n")
		),
		"</sitemapindex>",
		"",
	].join("\n");
}

// ── merchant feed ────────────────────────────────────────────────────────────

export interface MerchantPrice {
	/** Decimal amount: `79.9` or `"79.90"`. */
	amount: number | string;
	/** ISO 4217 code, e.g. `"BRL"`. */
	currency: string;
}

const AVAILABILITY = ["in_stock", "out_of_stock", "preorder", "backorder"] as const;
const CONDITION = ["new", "refurbished", "used"] as const;
const GENDER = ["male", "female", "unisex"] as const;
const AGE_GROUP = ["newborn", "infant", "toddler", "kids", "adult"] as const;

/** One product of a Google Merchant Center feed (product data specification). */
export interface MerchantProduct {
	/** Unique and stable, up to 50 characters. */
	id: string;
	/** Up to 150 characters. */
	title: string;
	/** Up to 5,000 characters. */
	description: string;
	/** Absolute URL of the product page. */
	link: string;
	/** Absolute URL of the main image. */
	imageLink: string;
	/** Up to 10 more images. */
	additionalImageLinks?: string[];
	availability: (typeof AVAILABILITY)[number];
	price: MerchantPrice;
	/** Must not exceed `price`, same currency. */
	salePrice?: MerchantPrice;
	/** @default "new" */
	condition?: (typeof CONDITION)[number];
	brand?: string;
	/** 8, 12, 13 or 14 digits with a valid GS1 check digit. */
	gtin?: string;
	mpn?: string;
	googleProductCategory?: string;
	productType?: string;
	itemGroupId?: string;
	color?: string;
	size?: string;
	gender?: (typeof GENDER)[number];
	ageGroup?: (typeof AGE_GROUP)[number];
	material?: string;
	pattern?: string;
}

export interface MerchantFeedOptions {
	/** Channel title, usually the store name. */
	title: string;
	/** Absolute URL of the store. */
	link: string;
	description: string;
}

// oxlint-disable-next-line eslint/no-control-regex -- strips what XML 1.0 cannot carry
const XML_INVALID = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;
const text = (s: string) => escapeHtml(s.replace(XML_INVALID, ""));
const isUrl = (s: string) => {
	try {
		return /^https?:$/.test(new URL(s).protocol) && s.length <= 2000;
	} catch {
		return false;
	}
};

/** GS1 check digit: weights 3,1,3... from the digit left of the check digit. */
function gtinValid(g: string) {
	if (!/^(\d{8}|\d{12,14})$/.test(g)) return false;
	const sum = [...g.slice(0, -1)].reverse().reduce((a, d, i) => a + Number(d) * (i % 2 ? 1 : 3), 0);
	return (10 - (sum % 10)) % 10 === Number(g.at(-1));
}

function money(p: MerchantProduct, field: "price" | "sale_price", m: MerchantPrice) {
	const bad = (why: string) =>
		new Error(`[ca-ui] merchantFeed: product "${p.id}": ${field} ${why}`);
	if (!/^[A-Z]{3}$/.test(m.currency)) throw bad(`currency "${m.currency}" is not an ISO 4217 code`);
	const n =
		typeof m.amount === "number"
			? m.amount
			: /^\d+(\.\d+)?$/.test(m.amount)
				? Number(m.amount)
				: NaN;
	if (!Number.isFinite(n) || n < 0) throw bad(`amount "${m.amount}" is not a non-negative decimal`);
	return { n, text: `${n.toFixed(2)} ${m.currency}` };
}

function oneOf<T extends string>(p: MerchantProduct, field: string, v: T, allowed: readonly T[]) {
	if (!allowed.includes(v))
		throw new Error(
			`[ca-ui] merchantFeed: product "${p.id}": ${field} "${v}" is not one of ${allowed.join(", ")}`
		);
}

function item(p: MerchantProduct): string {
	const fail = (field: string, why: string) =>
		new Error(`[ca-ui] merchantFeed: product "${p.id || "(no id)"}": ${field} ${why}`);
	if (!p.id || p.id.length > 50) throw fail("id", "is required and at most 50 characters");
	if (!p.title || p.title.length > 150)
		throw fail("title", "is required and at most 150 characters");
	if (!p.description || p.description.length > 5000)
		throw fail("description", "is required and at most 5,000 characters");
	if (!isUrl(p.link)) throw fail("link", "must be an absolute http(s) URL");
	if (!isUrl(p.imageLink)) throw fail("image_link", "must be an absolute http(s) URL");
	const extra = p.additionalImageLinks ?? [];
	if (extra.length > 10 || !extra.every(isUrl))
		throw fail("additional_image_link", "takes up to 10 absolute http(s) URLs");
	oneOf(p, "availability", p.availability, AVAILABILITY);
	oneOf(p, "condition", p.condition ?? "new", CONDITION);
	if (p.gender) oneOf(p, "gender", p.gender, GENDER);
	if (p.ageGroup) oneOf(p, "age_group", p.ageGroup, AGE_GROUP);
	if (p.gtin !== undefined && !gtinValid(p.gtin))
		throw fail("gtin", `"${p.gtin}" is not a valid GTIN (8, 12, 13 or 14 digits with check digit)`);
	const price = money(p, "price", p.price);
	const sale = p.salePrice && money(p, "sale_price", p.salePrice);
	if (sale && (sale.n > price.n || p.salePrice?.currency !== p.price.currency))
		throw fail("sale_price", "must not exceed price and must share its currency");

	const tag = (name: string, value: string | undefined) =>
		value ? `      <g:${name}>${text(value)}</g:${name}>` : "";
	return [
		"    <item>",
		tag("id", p.id),
		tag("title", p.title),
		tag("description", p.description),
		tag("link", p.link),
		tag("image_link", p.imageLink),
		...extra.map((u) => tag("additional_image_link", u)),
		tag("availability", p.availability),
		tag("price", price.text),
		tag("sale_price", sale?.text),
		tag("condition", p.condition ?? "new"),
		tag("brand", p.brand),
		tag("gtin", p.gtin),
		tag("mpn", p.mpn),
		p.gtin || p.mpn ? "" : tag("identifier_exists", "no"),
		tag("google_product_category", p.googleProductCategory),
		tag("product_type", p.productType),
		tag("item_group_id", p.itemGroupId),
		tag("color", p.color),
		tag("size", p.size),
		tag("gender", p.gender),
		tag("age_group", p.ageGroup),
		tag("material", p.material),
		tag("pattern", p.pattern),
		"    </item>",
	]
		.filter(Boolean)
		.join("\n");
}

/**
 * Builds a Google Merchant Center product feed (RSS 2.0 with the `g:` namespace). Validates every
 * product against the product data specification (required attributes, enums, lengths, price format,
 * GTIN check digit) and throws naming the product, so a bad row fails the build instead of the
 * Merchant Center upload. Products without `gtin` and `mpn` get `identifier_exists` = `no`.
 */
export function merchantFeed(products: MerchantProduct[], o: MerchantFeedOptions): string {
	const seen = new Set<string>();
	for (const p of products) {
		if (seen.has(p.id)) throw new Error(`[ca-ui] merchantFeed: duplicate product id "${p.id}"`);
		seen.add(p.id);
	}
	return [
		'<?xml version="1.0" encoding="UTF-8"?>',
		'<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">',
		"  <channel>",
		`    <title>${text(o.title)}</title>`,
		`    <link>${text(o.link)}</link>`,
		`    <description>${text(o.description)}</description>`,
		...products.map(item),
		"  </channel>",
		"</rss>",
		"",
	].join("\n");
}

// ── IndexNow ─────────────────────────────────────────────────────────────────

export interface IndexNowConfig {
	/** Host the URLs belong to, e.g. `"acme.test"`. */
	host: string;
	/** 8 to 128 characters of `a-z A-Z 0-9 -`. Serve it as `/<key>.txt` (the file's text is the key). */
	key: string;
	/** Where the key file is served. @default `https://<host>/<key>.txt` */
	keyLocation?: string;
	/** @default "https://api.indexnow.org/IndexNow" */
	endpoint?: string;
	/** @default globalThis.fetch */
	fetch?: (url: string, init: RequestInit) => Promise<Response>;
}

export interface IndexNowResult {
	/** URLs sent. */
	submitted: number;
	/** HTTP requests made (batches of 10,000). */
	requests: number;
	/** `false` when a batch was not accepted (HTTP 200 and 202 are). */
	ok: boolean;
	/** Status of the first rejected batch, else of the last one (200 when nothing was sent). */
	status: number;
}

/**
 * Tells IndexNow search engines about changed URLs. Validates the key and that every URL is absolute
 * and on `host` before sending anything; sends batches of at most 10,000 URLs.
 */
export async function indexNow(c: IndexNowConfig, urls: string[]): Promise<IndexNowResult> {
	if (!/^[A-Za-z0-9-]{8,128}$/.test(c.key))
		throw new Error(
			"[ca-ui] indexNow: key must be 8 to 128 characters of letters, digits and dashes"
		);
	for (const u of urls) {
		let host: string;
		try {
			host = new URL(u).host;
		} catch {
			throw new Error(`[ca-ui] indexNow: "${u}" is not an absolute URL`);
		}
		if (host !== c.host) throw new Error(`[ca-ui] indexNow: "${u}" is not on host ${c.host}`);
	}
	const send = c.fetch ?? ((url, init) => fetch(url, init));
	const result: IndexNowResult = { submitted: urls.length, requests: 0, ok: true, status: 200 };
	for (let i = 0; i < urls.length; i += 10_000) {
		const res = await send(c.endpoint ?? "https://api.indexnow.org/IndexNow", {
			method: "POST",
			headers: { "content-type": "application/json; charset=utf-8" },
			body: JSON.stringify({
				host: c.host,
				key: c.key,
				keyLocation: c.keyLocation ?? `https://${c.host}/${c.key}.txt`,
				urlList: urls.slice(i, i + 10_000),
			}),
		});
		result.requests += 1;
		if (result.ok) result.status = res.status;
		if (res.status !== 200 && res.status !== 202 && result.ok) result.ok = false;
	}
	return result;
}
