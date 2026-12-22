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

/** The "build with" journey: where a visitor starts, in the order a product gets built (see `Journey.astro`). */
interface JourneyStep {
	/** 1-based position in the journey; `Journey.astro` lists the destinations that have one in this order. */
	step: number;
	question: string;
}

/** One top-level destination of the site. This is the only list of them: the header, the footer and the journey derive from it. */
export interface Destination extends DocsSection {
	/** What is there: the phone menu shows it, and the journey as its answer. */
	description: string;
	/** `false`: not in the header (it has no room for more), only in the footer. Defaults to shown. */
	header?: false;
	journey?: JourneyStep;
}

export const DESTINATIONS = [
	{ id: "docs", label: "Docs", href: "/docs/", description: "Guides, recipes and every prop" },
	{
		id: "agents",
		label: "Agents",
		href: "/docs/getting-started/agents/",
		description: "Skills, MCP and prompts for your AI",
	},
	{
		id: "gallery",
		label: "Gallery",
		href: "/gallery/",
		description: "Every component, section and effect, live",
		journey: {
			step: 3,
			question: "What goes in it?",
		},
	},
	{
		id: "styles",
		label: "Styles",
		href: "/styles/",
		description: "One theme object, six design languages",
		journey: {
			step: 1,
			question: "How should it look?",
		},
	},
	{
		id: "templates",
		label: "Templates",
		href: "/templates/",
		description: "Whole app screens to open and copy",
		journey: {
			step: 2,
			question: "Where do I start?",
		},
	},
	{
		id: "theme",
		label: "Theme Studio",
		href: "/theme/",
		description: "Colour, type, radius and density",
		journey: { step: 4, question: "Is it my brand?" },
	},
	{
		id: "atlas",
		label: "Design atlas",
		href: "/atlas/",
		description: "Design terms, with their traits and risks",
		header: false,
	},
	{
		id: "changelog",
		label: "Changelog",
		href: "/changelog/",
		description: "What each release brings",
	},
] as const satisfies readonly Destination[];

/** The header's sections. */
export const SECTIONS: DocsSection[] = DESTINATIONS.filter((d) => !("header" in d)).map(
	({ id, label, href, description }) => ({ id, label, href, description })
);

/** The footer's site links: every destination, in the same order. */
export const FOOTER_LINKS: DocsSection[] = DESTINATIONS.map(({ id, label, href }) => ({
	id,
	label,
	href,
}));

/** The journey steps in order, each with the destination's own label and address. */
export const JOURNEY = DESTINATIONS.flatMap((d) =>
	"journey" in d
		? [{ id: d.id, label: d.label, href: d.href, answer: d.description, ...d.journey }]
		: []
).sort((a, b) => a.step - b.step);
export type JourneyId = (typeof JOURNEY)[number]["id"];

export interface DocMeta {
	slug: string;
	title: string;
	description: string;
	group: Group;
	order?: number;
}

export const docHref = (slug: string) => (slug === "index" ? "/docs/" : `/docs/${slug}/`);

/** Sidebar tree and flat reading order, derived from the collection (no hand-kept list to drift). */
export function buildNav(docs: DocMeta[]): { groups: DocsNavGroup[]; flat: DocMeta[] } {
	const byGroup = GROUPS.map((label) => ({
		label,
		docs: docs
			.filter((d) => d.group === label)
			.sort((a, b) => (a.order ?? 1e9) - (b.order ?? 1e9) || a.title.localeCompare(b.title)),
	}));
	return {
		groups: byGroup.map((g) => ({
			label: g.label,
			items: g.docs.map((d) => ({ href: docHref(d.slug), title: d.title })),
		})),
		flat: byGroup.flatMap((g) => g.docs),
	};
}
