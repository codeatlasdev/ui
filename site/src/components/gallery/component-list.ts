// The list /gallery/ starts with: the docs pages of the library, in the groups of the docs, A to Z.
import { docHref, GROUPS } from "../../lib/nav.ts";

export interface ListedDoc {
	/** `inputs/button`; a group's overview has no slash. */
	id: string;
	title: string;
	group: string;
}

/** The groups that hold parts of the library; the ones before them are guides. What is not a component comes last. */
const [foundation, ...parts] = GROUPS.slice(GROUPS.indexOf("Foundation"));
const PARTS = [...parts, foundation];

export function componentList(docs: readonly ListedDoc[]) {
	// A group's overview only lists the others; Map is one page, the group's own.
	const pages = docs.filter((d) => !/overview$|\(deprecated\)$/.test(d.title));
	return PARTS.map((label) => ({
		label,
		slug: label.toLowerCase().replaceAll(" ", "-"),
		items: pages
			.filter((d) => d.group === label)
			.map((d) => ({ title: d.title, href: docHref(d.id) }))
			.sort((a, b) => a.title.localeCompare(b.title, "en")),
	})).filter((g) => g.items.length);
}
