import { trimEndRun } from "../utils/trim.js";
// ─── AEO: per-section llms.txt, Markdown twins and their discovery link ──────
// `@codeatlasdev/ui/seo/aeo`. Pure and framework-free: `caAeo()` (`@codeatlasdev/ui/astro`) wires it
// into an Astro site; any server can call `aeoHandle`. Built on `llmsTxt` and `markdownNegotiation`.
import { type LlmsSection, llmsTxt, markdownNegotiation } from "./llms.js";

export interface AeoSection extends LlmsSection {
	/** Path of the section without slashes at the ends, e.g. `"produtos"` or `"blog/guias"`. Its file is `/<slug>/llms.txt`. */
	slug: string;
	/** Blockquote of the section's file and its description in the site's. @default the site's summary (file only) */
	summary?: string;
}

export interface AeoLlmsInput {
	title: string;
	summary: string;
	intro?: string[];
	/** Origin put before every path of the `llms.txt` files (`"https://acme.test"`): llms.txt links should be absolute. */
	site?: string;
	sections: AeoSection[];
}

export interface AeoOptions {
	llms?: AeoLlmsInput;
	/** Markdown of each page by pathname (`"/produtos"`, `"/"`). Pages listed here get a `.md` twin and the discovery link. */
	twins?: Record<string, string>;
}

const SLUG = /^[A-Za-z0-9._~-]+(\/[A-Za-z0-9._~-]+)*$/;

/** `{ "/llms.txt": site index, "/<slug>/llms.txt": one file per section }`. The site file links to the sections' files. */
export function llmsFiles(i: AeoLlmsInput): Record<string, string> {
	const site = trimEndRun(i.site ?? "", /\//);
	const files: Record<string, string> = {};
	for (const s of i.sections) {
		if (!SLUG.test(s.slug) || s.slug.split("/").some((p) => p === "." || p === ".."))
			throw new Error(
				`[ca-ui] llmsFiles: slug "${s.slug}" must be a path without leading, trailing or empty segments`
			);
		if (`/${s.slug}/llms.txt` in files)
			throw new Error(`[ca-ui] llmsFiles: duplicate section slug "${s.slug}"`);
		files[`/${s.slug}/llms.txt`] = llmsTxt({
			title: i.title,
			summary: s.summary ?? i.summary,
			sections: [s],
		});
	}
	files["/llms.txt"] = llmsTxt({
		title: i.title,
		summary: i.summary,
		intro: i.intro,
		sections: [
			{
				heading: "Sections",
				links: i.sections.map((s) => ({
					title: s.heading,
					href: `${site}/${s.slug}/llms.txt`,
					description: s.summary,
				})),
			},
		],
	});
	return files;
}

/** Where a page's Markdown twin lives: `/` is `/index.md`, `/a/b/` is `/a/b.md`. */
export function markdownTwinHref(pathname: string): string {
	const p = trimEndRun(pathname, /\//);
	return `${p || "/index"}.md`;
}

/** Adds `<link rel="alternate" type="text/markdown">` before `</head>`. Idempotent; leaves fragments alone. */
export function withMarkdownAlternate(html: string, href: string): string {
	const link = `<link rel="alternate" type="text/markdown" href="${href.replace(/"/g, "&quot;")}">`;
	return html.includes(link) ? html : html.replace(/<\/head>/i, `${link}</head>`);
}

/** Every static file the options produce, by URL path: the `llms.txt` files and the `.md` twins. */
export function aeoAssets(o: AeoOptions): Record<string, { body: string; type: string }> {
	const assets: Record<string, { body: string; type: string }> = {};
	for (const [path, body] of Object.entries(o.llms ? llmsFiles(o.llms) : {}))
		assets[path] = { body, type: "text/plain; charset=utf-8" };
	for (const [path, body] of Object.entries(o.twins ?? {}))
		assets[markdownTwinHref(path)] = { body, type: "text/markdown; charset=utf-8" };
	return assets;
}

type Ctx = { request: Request; url: URL };

/**
 * Request handler behind `caAeo`: serves the `llms.txt` files, answers `Accept: text/markdown` (and AI
 * bots) with the page's twin, and adds the discovery link to the HTML of pages that have one.
 */
export function aeoHandle(
	o: AeoOptions
): (ctx: Ctx, next: () => Promise<Response>) => Promise<Response> {
	const files = o.llms ? llmsFiles(o.llms) : {};
	const twins = o.twins ?? {};
	const key = (pathname: string) => trimEndRun(pathname, /\//) || "/";
	const negotiate = markdownNegotiation({ markdown: (p) => twins[key(p)] }) as unknown as (a: {
		event: Ctx;
		resolve: () => Promise<Response>;
	}) => Promise<Response>;
	return async (ctx, next) => {
		const file = files[ctx.url.pathname];
		if (file !== undefined)
			return new Response(file, { headers: { "content-type": "text/plain; charset=utf-8" } });
		const res = await negotiate({ event: ctx, resolve: next });
		if (
			!(key(ctx.url.pathname) in twins) ||
			!res.headers.get("content-type")?.includes("text/html")
		)
			return res;
		return new Response(
			withMarkdownAlternate(await res.text(), markdownTwinHref(ctx.url.pathname)),
			res
		);
	};
}
