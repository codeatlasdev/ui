import type { IconComponent } from "../../types.js";

/** A top-level docs section shown in the header (e.g. Guide, API, Compat). */
export interface DocsSection {
	id: string;
	label: string;
	/** Landing page of the section. */
	href: string;
	/** What is there, in a few words: under the label in the phone menu of a page with no sidebar tree. */
	description?: string;
	/** Beside the label in the same menu. A component, so set it inside an island, not in an `.astro` prop. */
	icon?: IconComponent;
}

/** A page link in the sidebar. */
export interface DocsNavItem {
	href: string;
	title: string;
	/** HTTP method (GET, POST...) rendered as a MethodBadge. */
	badge?: string;
}

/** A labelled group of page links in the sidebar. */
export interface DocsNavGroup {
	label?: string;
	items: DocsNavItem[];
}

/** A heading in the "On this page" index. */
/** One side of the previous/next pager. */
export interface DocsPagerLink {
	href: string;
	title: string;
}

export interface DocsHeading {
	id: string;
	text: string;
	depth: 2 | 3;
}

/** One entry of the search index consumed by DocsSearch. */
export interface DocsSearchEntry {
	href: string;
	title: string;
	/** Section label shown as context for page hits. */
	section: string;
	description: string;
	/** Words a reader types that the page does not use (`login` for a sign-in page). They rank like the title. */
	keywords?: string[];
	/**
	 * The sections of the page, each a result of its own that opens at `id`. `keywords` are the words a
	 * reader types for that section; `summary` is the line shown under its name.
	 */
	headings: { text: string; id: string; keywords?: string[]; summary?: string }[];
	/** Plain body text, searched but never rendered. */
	text: string;
}
