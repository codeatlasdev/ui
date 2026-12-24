import { withoutTypos } from "./search-typo.js";
import type { DocsSearchEntry } from "./types.js";

export interface DocsSearchResult {
	href: string;
	title: string;
	context: string;
	kind: "page" | "heading";
	/** One line on why it is there: the page's description or the section's summary. */
	line?: string;
	/** A section listed right under its own page. */
	nested?: true;
}

/** Lowercase and strip diacritics so "configuracao" matches "configuração". */
export const fold = (s: string) =>
	s
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase();

/** Words a question has and a page's name does not. */
const FILLER = new Set("a an are can do doe how i is it my of the to with".split(" "));

/** The words of a text: "Sign-in" reads as "sign in", and a plural as its singular. */
const words = (s: string) =>
	fold(s)
		.split(/[^\p{L}\p{N}]+/u)
		.filter(Boolean)
		.map((w) => (w.length > 3 && /[^s]s$/.test(w) ? w.slice(0, -1) : w));

const terms = (query: string) => {
	const all = words(query);
	const said = all.filter((w) => !FILLER.has(w));
	return said.length ? said : all;
};

/** Each name as ` its terms `, to find a whole query in it. */
const named = (names: string[]) => names.map((n) => ` ${terms(n).join(" ")} `);

/** A space before every word, so `includes(" " + term)` finds the start of one. */
const spaced = (s: string) => ` ${words(s).join(" ")}`;

/** An entry's words, split once: splitting every body on every keystroke is what a reader would feel. */
const cache = new WeakMap<DocsSearchEntry, ReturnType<typeof prepare>>();
const prepare = (e: DocsSearchEntry) => {
	const title = spaced(e.title);
	const fields: [string, number][] = [
		[title, 20],
		[spaced((e.keywords ?? []).join(" ")), 15],
		[spaced(e.headings.flatMap((h) => [h.text, ...(h.keywords ?? [])]).join(" ")), 6],
		[spaced(e.description), 4],
		[spaced(e.text), 1],
	];
	return {
		title,
		fields,
		all: fields.map(([text]) => text).join(""),
		names: named([e.title, ...(e.keywords ?? [])]),
		headings: e.headings.map((h) => ({
			...h,
			words: spaced([h.text, ...(h.keywords ?? [])].join(" ")),
			names: named(h.keywords ?? []),
		})),
	};
};

/** How well a whole query names something: `exact` when it is one of the names. */
const nameScore = (names: string[], phrase: string, exact: number) => {
	if (names.includes(` ${phrase} `)) return exact;
	return names.some((n) => n.includes(` ${phrase} `)) ? 50 : 0;
};

/** Sections listed for one page: more would push the other pages out of sight. */
const PER_PAGE = 2;

const known = (e: DocsSearchEntry) => {
	let words = cache.get(e);
	if (!words) cache.set(e, (words = prepare(e)));
	return words;
};

/**
 * Every term must match. A query with no results is tried again with its typos read. A query that is a section's keyword ranks first, then one that is a page's title or
 * keyword; then the terms found in the title, the keywords, the headings, the description and the body, in that
 * order. A page's sections follow it; a section that answers better than its page stands without it.
 * Returns at most `limit` results.
 */
export function searchDocs(
	index: DocsSearchEntry[],
	query: string,
	limit = 12
): DocsSearchResult[] {
	const asked = terms(query);
	if (!asked.length) return [];
	const found = rank(index, asked, limit);
	if (found.length) return found;
	// Titles and keywords first: a typo is most likely for a name.
	const read = withoutTypos(asked, () => {
		const all = index.map(known);
		return [...all.flatMap((k) => [k.fields[0][0], k.fields[1][0]]), ...all.map((k) => k.all)];
	});
	return read ? rank(index, read, limit) : [];
}

function rank(index: DocsSearchEntry[], asked: string[], limit: number): DocsSearchResult[] {
	const phrase = asked.join(" ");
	const groups: { rows: DocsSearchResult[]; score: number }[] = [];
	for (const e of index) {
		const { title, fields, all, names, headings } = known(e);
		if (!asked.every((t) => all.includes(t))) continue;
		let score = 10 + (title.startsWith(` ${asked[0]}`) ? 5 : 0) + nameScore(names, phrase, 200);
		for (const t of asked) score += fields.find(([text]) => text.includes(` ${t}`))?.[1] ?? 0;
		const hits: { r: DocsSearchResult; score: number }[] = [];
		for (const h of headings) {
			if (!asked.every((t) => h.words.includes(t) || title.includes(t))) continue;
			const found = asked.filter((t) => h.words.includes(t)).length;
			if (!found) continue;
			hits.push({
				r: {
					href: `${e.href}#${h.id}`,
					title: h.text,
					context: e.title,
					kind: "heading",
					...(h.summary && { line: h.summary }),
				},
				score: 5 + found * 6 + nameScore(h.names, phrase, 300),
			});
		}
		hits.sort((a, b) => b.score - a.score);
		const best = hits[0]?.score ?? 0;
		const rows = hits.slice(0, PER_PAGE).map((hit) => hit.r);
		if (score >= best) {
			for (const r of rows) r.nested = true;
			rows.unshift({
				href: e.href,
				title: e.title,
				context: e.section,
				kind: "page",
				...(e.description && { line: e.description }),
			});
		}
		groups.push({ rows, score: Math.max(score, best) });
	}
	return groups
		.sort((a, b) => b.score - a.score)
		.flatMap((g) => g.rows)
		.slice(0, limit);
}
