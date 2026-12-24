import type { DocsNavGroup, DocsSection } from "@codeatlasdev/ui";

/** Sidebar groups, in display order. A doc's frontmatter `group` must be one of these. */
export const GROUPS = [
	"Getting started",
	"Agents",
	"Guides",
	"Recipes",
	"Concepts",
	"Foundation",
	"Surfaces",
	"Inputs",
	"Display",
	"Feedback",
	"Navigation",
	"Layout",
	"Motion",
	"Charts",
	"Map",
	"Docs kit",
] as const;
export type Group = (typeof GROUPS)[number];

/** One top-level destination of the site. This is the only list of them: the header and the footer (nav-footer.ts) derive from it. */
export interface Destination extends DocsSection {
	/** What is there: the phone menu shows it. */
	description: string;
	/** `false`: only in the footer, the header names six things a visitor looks for. Defaults to shown. */
	header?: false;
}

export const DESTINATIONS = [
	{
		id: "start",
		label: "Get started",
		href: "/docs/getting-started/installation/",
		description: "Install it in SvelteKit or Astro",
	},
	{
		id: "gallery",
		label: "Components",
		href: "/gallery/",
		description: "Every component, live, with its code",
	},
	{
		id: "templates",
		label: "Templates",
		href: "/templates/",
		description: "Whole app screens to open and copy",
	},
	{
		id: "theme",
		label: "Themes",
		href: "/theme/",
		description: "Colour, type, corners and density, live",
	},
	{
		id: "agents",
		label: "Use with AI",
		href: "/docs/getting-started/agents/",
		description: "Set up your coding agent in one command",
	},
	{ id: "docs", label: "Docs", href: "/docs/", description: "Guides, recipes and every prop" },
	{
		id: "styles",
		label: "Design styles",
		href: "/styles/",
		description: "One theme object, six design languages",
		header: false,
	},
	{
		id: "atlas",
		label: "Design glossary",
		href: "/atlas/",
		description: "Design terms, with their traits and risks",
		header: false,
	},
	{
		id: "changelog",
		label: "Changelog",
		href: "/changelog/",
		description: "What each release brings",
		header: false,
	},
] as const satisfies readonly Destination[];

/** The header's sections. */
export const SECTIONS: DocsSection[] = DESTINATIONS.filter((d) => !("header" in d)).map(
	({ id, label, href, description }) => ({ id, label, href, description })
);

export interface DocMeta {
	slug: string;
	title: string;
	description: string;
	group: Group;
	order?: number;
}

export const docHref = (slug: string) => (slug === "index" ? "/docs/" : `/docs/${slug}/`);

/** Groups a reader looks a name up in: alphabetical. The others are read in their `order`. */
const BY_NAME: ReadonlySet<Group> = new Set([
	"Surfaces",
	"Inputs",
	"Display",
	"Feedback",
	"Navigation",
	"Layout",
	"Motion",
	"Charts",
	"Map",
]);

const inOrder = (a: DocMeta, b: DocMeta) =>
	(a.order ?? 1e9) - (b.order ?? 1e9) || a.title.localeCompare(b.title);
/** An overview (`order: 0`) stays first. */
const byName = (a: DocMeta, b: DocMeta) =>
	Number(b.order === 0) - Number(a.order === 0) || a.title.localeCompare(b.title);

/** Sidebar tree and flat reading order, derived from the collection (no hand-kept list to drift). */
export function buildNav(docs: DocMeta[]): { groups: DocsNavGroup[]; flat: DocMeta[] } {
	const byGroup = GROUPS.map((label) => ({
		label,
		docs: docs.filter((d) => d.group === label).sort(BY_NAME.has(label) ? byName : inOrder),
	}));
	return {
		groups: byGroup.map((g) => ({
			label: g.label,
			items: g.docs.map((d) => ({ href: docHref(d.slug), title: d.title })),
		})),
		flat: byGroup.flatMap((g) => g.docs),
	};
}
