import { SITE } from "../../../packages/ui/src/cli/agent-guide.ts";
// What a search result shows of a page: its address as a trail of names, and a description that is not cut in half.
import { breadcrumbList, graph } from "../../../packages/ui/src/lib/seo/jsonld.ts";
import { DESTINATIONS } from "./nav.ts";

/** `/docs/` to "Docs": the destinations that are the first part of an address. */
const SECTIONS = new Map<string, string>(DESTINATIONS.map((d) => [d.href, d.label]));

/** Cuts at a word, with an ellipsis, so the whole is at most `max` characters. */
export function clip(text: string, max: number): string {
	if (text.length <= max) return text;
	const room = max - 1;
	const cut = text.slice(0, room);
	const whole = /[\s,:;.]/.test(text[room]) ? cut : cut.slice(0, cut.lastIndexOf(" "));
	return `${whole.replace(/[\s,:;.·-]+$/, "")}…`;
}

const DESCRIPTION_MAX = 160;
/** Whole sentences up to the length a result shows, or one cut at a word when the first is longer. */
export function metaDescription(text: string): string {
	if (text.length <= DESCRIPTION_MAX) return text;
	const end = text.slice(0, DESCRIPTION_MAX).lastIndexOf(". ");
	return end >= 50 ? text.slice(0, end + 1) : clip(text, DESCRIPTION_MAX);
}

/**
 * Pages a search engine reads for their links and does not list: a numbered demo repeats its component's docs page, and
 * an admin template repeats the app's screen behind a sign-in (its sign-in page is its own).
 */
export const followOnly = (pathname: string): boolean =>
	/^\/gallery\/(\d+|page-admin-(?!sign-in)[\w-]+)\/$/.test(pathname);

/** `listed`: false for a page that says little a search could want, so the pages that do are found. */
export const robots = (pathname: string, noindex: boolean, listed = true): string => {
	if (noindex) return "noindex,nofollow";
	return !listed || followOnly(pathname)
		? "noindex, follow"
		: "index,follow,max-image-preview:large";
};

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** A page's name from its title: "Svelte data table (DataTable)" is DataTable, "Svelte button component" Button. */
const crumbName = (title: string) =>
	/^Svelte .*\((\w+)\)$/.exec(title)?.[1] ??
	capital(title.replace(/: Svelte 5 .*$|^Svelte | components?$/g, ""));

/** Home, the section, the docs group and the page, by name: the trail a result shows in place of the address. */
export function breadcrumbs(pathname: string, title: string) {
	const [section, ...rest] = pathname.split("/").filter(Boolean);
	const name = SECTIONS.get(`/${section}/`);
	return graph(
		breadcrumbList([
			{ name: "CodeAtlas UI", href: `${SITE}/` },
			...(name ? [{ name, href: `${SITE}/${section}/` }] : []),
			...(section === "docs" && rest.length > 1
				? [{ name: capital(rest[0].replaceAll("-", " ")), href: `${SITE}/docs/${rest[0]}/` }]
				: []),
			...(rest.length || !name ? [{ name: crumbName(title), href: `${SITE}${pathname}` }] : []),
		])
	);
}
