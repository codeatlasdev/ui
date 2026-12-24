// What the site search reads: every docs page, the templates and the top-level pages.
import type { DocsSearchEntry } from "../../../packages/ui/src/lib/components/Docs/types.ts";
import { ITEMS } from "./gallery-items.ts";
import { DESTINATIONS, docHref } from "./nav.ts";
import { sections } from "./search-sections.ts";
import { SEARCH_WORDS } from "./search-words.ts";

export interface SearchDoc {
	id: string;
	data: { title: string; description: string; group: string; keywords?: string[] };
	body?: string;
}

/** Body text is only searched, never shown, and the search reads it word by word: each word once says the same. */
const words = (md: string) =>
	[
		...new Set(
			md
				.replace(/^import .*$/gm, "")
				.replace(/<[^>]+>/g, " ")
				.replace(/```[\s\S]*?```/g, " ")
				.toLowerCase()
				.split(/[^\p{L}\p{M}\p{N}]+/u)
		),
	].join(" ");

const keywordsOf = (key: string, own: string[] = []) => {
	const all = [...own, ...(SEARCH_WORDS[key] ?? [])];
	return all.length ? { keywords: all } : {};
};

const docEntry = ({ id, data, body = "" }: SearchDoc): DocsSearchEntry => ({
	href: docHref(id),
	title: data.title,
	section: data.group,
	description: data.description,
	...keywordsOf(id, data.keywords),
	headings: sections(id, body),
	text: words(body),
});

const page = (
	href: string,
	title: string,
	section: string,
	description: string,
	key: string
): DocsSearchEntry => ({
	href,
	title,
	section,
	description,
	...keywordsOf(key),
	headings: [],
	text: "",
});

export const buildSearchIndex = (docs: SearchDoc[]): DocsSearchEntry[] => [
	...docs.map(docEntry),
	// The admin screens are the app's behind a sign-in: one result for each is enough.
	...ITEMS.filter((i) => i.kind === "page" && !i.auth).map((i) =>
		page(`/gallery/${i.id}/`, `${i.title} template`, "Templates", i.summary, i.id)
	),
	...DESTINATIONS.filter((d) => !["start", "agents", "docs"].includes(d.id)).map((d) =>
		page(d.href, d.label, "Pages", d.description, d.id)
	),
];
