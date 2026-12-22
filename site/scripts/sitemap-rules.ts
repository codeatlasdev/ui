// What the sitemap lists and when each page last changed. Both read the source of truth: the robots tag of the built
// page, and the last commit of the file the page is written in.

import { existsSync, readFileSync } from "node:fs";
import { git } from "../../scripts/lib/proc.ts";

const REPO = new URL("../../", import.meta.url).pathname;
const DIST = new URL("../dist/", import.meta.url).pathname;

export const isNoindex = (html: string): boolean =>
	[...html.matchAll(/<meta\b[^>]*>/g)].some(
		([tag]) => /name="robots"/.test(tag) && /content="[^"]*noindex/.test(tag)
	);

/** The files a page can be written in, relative to the repository; none for a page generated from data. */
export function sourcesOf(path: string): string[] {
	const slug = path.replace(/^\/|\/$/g, "");
	if (/^changelog\/\d/.test(slug)) return [`site/src/content/${slug}.mdx`];
	if (slug === "docs") return ["site/src/content/docs/index.mdx"];
	if (!slug.startsWith("docs/")) return [];
	return [`site/src/content/${slug}.mdx`, `site/src/content/${slug}/index.mdx`];
}

/** `git log --format=@%cI --name-only`, newest first: the first date a file appears under is its last change. */
export function datesFromLog(log: string): Map<string, string> {
	const dates = new Map<string, string>();
	let date = "";
	for (const line of log.split("\n")) {
		if (line.startsWith("@")) date = line.slice(1);
		else if (line && !dates.has(line)) dates.set(line, date);
	}
	return dates;
}

let known: Map<string, string> | undefined;
const dates = (): Map<string, string> => {
	// A shallow clone dates every file by the checkout: no date is better than a wrong one.
	known ??=
		git(["rev-parse", "--is-shallow-repository"], REPO).trim() === "true"
			? new Map()
			: datesFromLog(git(["log", "--format=@%cI", "--name-only", "--", "site/src/content"], REPO));
	return known;
};

/** For `sitemap()` of `@astrojs/sitemap`, which runs once the pages are on disk. */
export const sitemapRules = {
	filter(url: string): boolean {
		const file = `${DIST}${new URL(url).pathname.slice(1)}index.html`;
		return existsSync(file) && !isNoindex(readFileSync(file, "utf8"));
	},
	serialize<T extends { url: string; lastmod?: string }>(item: T): T {
		const lastmod = sourcesOf(new URL(item.url).pathname)
			.map((f) => dates().get(f))
			.find(Boolean);
		return lastmod ? { ...item, lastmod } : item;
	},
};
