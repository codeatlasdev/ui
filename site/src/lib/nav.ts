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
	answer: string;
}

/** One top-level destination of the site. This is the only list of them: the header, the footer and the journey derive from it. */
export interface Destination extends DocsSection {
	/** `false`: not in the header (it has no room for more), only in the footer. Defaults to shown. */
	header?: false;
	journey?: JourneyStep;
}

export const DESTINATIONS = [
	{ id: "docs", label: "Docs", href: "/docs/" },
	{ id: "agents", label: "Agents", href: "/docs/getting-started/agents/" },
	{
		id: "gallery",
		label: "Gallery",
		href: "/gallery/",
		journey: {
			step: 3,
			question: "What goes in it?",
			answer: "Every component, section and effect, live",
		},
	},
	{
		id: "styles",
		label: "Styles",
		href: "/styles/",
		journey: {
			step: 1,
			question: "How should it look?",
			answer: "One theme object, six design languages",
		},
	},
	{
		id: "templates",
		label: "Templates",
		href: "/templates/",
		journey: {
			step: 2,
			question: "Where do I start?",
			answer: "Whole app screens to open and copy",
		},
	},
	{
		id: "theme",
		label: "Theme Studio",
		href: "/theme/",
		journey: { step: 4, question: "Is it my brand?", answer: "Colour, type, radius and density" },
	},
	{ id: "atlas", label: "Design atlas", href: "/atlas/", header: false },
	{ id: "changelog", label: "Changelog", href: "/changelog/" },
] as const satisfies readonly Destination[];

/** The header's sections. */
export const SECTIONS: DocsSection[] = DESTINATIONS.filter((d) => !("header" in d)).map(
	({ id, label, href }) => ({ id, label, href })
);

/** The footer's site links: every destination, in the same order. */
export const FOOTER_LINKS: DocsSection[] = DESTINATIONS.map(({ id, label, href }) => ({
	id,
	label,
	href,
}));

/** The journey steps in order, each with the destination's own label and address. */
export const JOURNEY = DESTINATIONS.flatMap((d) =>
	"journey" in d ? [{ id: d.id, label: d.label, href: d.href, ...d.journey }] : []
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
