/**
 * Heading ids of one docs page. Three things emit headings: the markdown body (`## Foo`, slugged by
 * Astro, and the table of contents links to those), `<Demo title>` and `<Props title>`. Each slugged on
 * its own, so two headings called "Props" or "Autoplay" shared an id and the in-page link and the
 * table of contents hit the first of them (#548).
 *
 * The docs route calls `startPage` with the body's own slugs before `<Content />` renders; the
 * components then take their id from `headingId`, which never returns one already taken on that page.
 * Body ids are never rewritten (the TOC points at them). A `<Demo>` keeps the plain catalog slug (it
 * is published as `…/#slug` in `catalog.json`), so a body heading that clashes with a demo title has
 * its component twin numbered, never the other way round: the demo slugs are claimed up front.
 */
// Plain ASCII on purpose, unlike the public `slugify` of `utils/search.ts` (folds accents): published `#anchors` must not move.
export const slugOf = (title: string): string =>
	title
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "");

/** `title="…"` literals of the `<Demo>` elements of an MDX body. */
export const demoTitles = (body: string): string[] =>
	[...body.matchAll(/<Demo\s[^>]*?\btitle="([^"]+)"/g)].map((m) => m[1]);

interface Page {
	taken: Set<string>;
	/** Demo slugs not rendered yet: reserved for their `<Demo>`. */
	reserved: Set<string>;
}
const pages = new Map<string, Page>();

/**
 * @param bodyIds ids Astro gave the markdown headings
 * @param body raw MDX source, to reserve the demo slugs
 */
export function startPage(path: string, bodyIds: string[], body: string): void {
	pages.set(path, { taken: new Set(bodyIds), reserved: new Set(demoTitles(body).map(slugOf)) });
}

const unique = (page: Page, base: string, own: boolean): string => {
	const free = (id: string) => !page.taken.has(id) && (own || !page.reserved.has(id));
	let id = base;
	for (let n = 1; !free(id); n++) id = `${base}-${n}`;
	page.taken.add(id);
	return id;
};

/**
 * Id for the heading a component renders on `path`. `demo` is true for `<Demo>`: it may take its
 * own reserved slug (the first time) and, like any heading, takes the next free number otherwise.
 */
export function headingId(path: string, title: string, demo = false): string {
	const base = slugOf(title);
	const page = pages.get(path);
	if (!page) return base;
	if (demo && page.reserved.has(base) && !page.taken.has(base)) {
		page.taken.add(base);
		return base;
	}
	return unique(page, base, false);
}

/**
 * What a props table is called: four tables called "Props" on one page tell a reader nothing. Its id stays the one of
 * "Props", which links on other pages point at.
 */
export function propsTitle(title: string | undefined, forNames: string | undefined): string {
	if (title) return title;
	const names = forNames?.split(/,\s*/) ?? [];
	return names.length === 1 || names.length === 2 ? `${names.join(" and ")} props` : "Props";
}

/** A line of "On this page". */
export interface TocEntry {
	id: string;
	text: string;
	depth: 2 | 3;
}

/** A Markdown heading, a demo or a props table; a fence is matched whole, so what it shows is skipped. */
const PLACES =
	/^(`{3,}|~{3,})[\s\S]*?^\1|^#{1,6} .+$|<Demo\s[^>]*?\btitle="([^"]+)"|<Props\b((?:(?!rows=)[\s\S])*)rows=/gm;

/**
 * Everything the page shows under a title, in its order. The ids are drawn the way the page draws them: `startPage`,
 * then `headingId` for each demo and table.
 * @param headings the headings Astro found in the Markdown
 */
export function tocOf(
	headings: readonly { slug: string; text: string; depth: number }[],
	body: string
): TocEntry[] {
	const page = "toc";
	startPage(
		page,
		headings.map((h) => h.slug),
		body
	);
	const own = headings.values();
	const out: TocEntry[] = [];
	for (const [match, fence, demo, props] of body.matchAll(PLACES)) {
		if (fence) continue;
		if (demo !== undefined) {
			out.push({ id: headingId(page, demo, true), text: demo.replaceAll("`", ""), depth: 2 });
		} else if (props !== undefined) {
			const attribute = (name: string) => new RegExp(`\\b${name}="([^"]+)"`).exec(props)?.[1];
			const title = attribute("title");
			out.push({
				id: headingId(page, title ?? "Props"),
				text: propsTitle(title, attribute("for")),
				depth: 2,
			});
		} else if (match) {
			const { value: h } = own.next();
			if (h?.depth === 2 || h?.depth === 3) out.push({ id: h.slug, text: h.text, depth: h.depth });
		}
	}
	pages.delete(page);
	return out;
}
