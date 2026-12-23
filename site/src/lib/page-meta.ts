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

/** Home, the section and the page, by name: the trail a result shows in place of the address. */
export function breadcrumbs(pathname: string, title: string) {
	const [section, ...rest] = pathname.split("/").filter(Boolean);
	const name = SECTIONS.get(`/${section}/`);
	return graph(
		breadcrumbList([
			{ name: "CodeAtlas UI", href: `${SITE}/` },
			...(name ? [{ name, href: `${SITE}/${section}/` }] : []),
			...(rest.length || !name
				? [{ name: title.replace(/: Svelte 5 .*$/, ""), href: `${SITE}${pathname}` }]
				: []),
		])
	);
}
