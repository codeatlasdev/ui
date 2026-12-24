// The sections of a docs page as search results: the anchor, and one line that says what is there.
import type { DocsSearchEntry } from "../../../packages/ui/src/lib/components/Docs/types.ts";
import { SEARCH_WORDS } from "./search-words.ts";

/** Long enough to fill the row of the dialog; the dialog cuts the rest. */
const LINE = 90;

const plain = (md: string) =>
	md
		.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
		.replace(/<\/?[A-Za-z][^>]*>/g, "")
		.replace(/[`*]/g, "")
		.trim();

/** The id Astro gives a Markdown heading (github-slugger): the anchor the page really has. */
const anchor = (heading: string) =>
	heading
		.toLowerCase()
		.replace(/[^\p{L}\p{N} _-]/gu, "")
		.replaceAll(" ", "-");

/** The first sentence-like line: prose first, then a list item. Tables, tags and imports say nothing. */
const summary = (section: string) => {
	const lines = section.split("\n");
	const line =
		lines.find((l) => /^[A-Za-z`[*]/.test(l) && !/^(import|export) /.test(l)) ??
		lines.find((l) => /^(- |\d+\. )/.test(l))?.replace(/^(- |\d+\. )/, "");
	const text = line && plain(line);
	if (!text || text.length <= LINE) return text;
	return `${text.slice(0, text.lastIndexOf(" ", LINE))}…`;
};

export const sections = (id: string, body: string): DocsSearchEntry["headings"] => {
	const seen = new Map<string, number>();
	const parts = body.replace(/```[\s\S]*?```/g, "").split(/^(#{2,3} .+)$/m);
	return parts.flatMap((part, i) => {
		const heading = /^#{2,3} (.+)$/.exec(part)?.[1];
		if (!heading) return [];
		const base = anchor(plain(heading));
		const n = seen.get(base) ?? 0;
		seen.set(base, n + 1);
		const slug = n ? `${base}-${n}` : base;
		const keywords = SEARCH_WORDS[`${id}#${slug}`];
		const line = summary(parts[i + 1] ?? "");
		return [
			{
				id: slug,
				text: plain(heading),
				...(line && { summary: line }),
				...(keywords && { keywords }),
			},
		];
	});
};
