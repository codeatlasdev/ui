// Assembles the site's llms-full.txt, the file an agent pastes whole into its context. Its shape does not depend
// on how many pages exist: the core path is in full, every other page is a heading, its prop names and a link
// to its own complete file (/llms/<slug>.txt, with the prose and the demo sources). tests/llms-budget.test.ts
// asserts that shape and a size cap.
import { CONSUMER_GUIDE, ENTRY_PAGES, llmsPagePath } from "./ai-entry.ts";
import { mdxToMarkdown } from "./mdx-to-markdown.ts";

export interface LlmsFullDoc {
	group: string;
	title: string;
	/** Path relative to `site`. */
	url: string;
	description: string;
	/** Raw MDX body. */
	body: string;
	/** Docs slug (`layout/form-page`): names the page's own file. */
	slug: string;
}

/**
 * The pages an agent reads before it writes a screen, in full: the introduction, setup, the recipes, the decision
 * tables, the workarounds, theming, mobile, i18n, the agent guide and the layout primitives. The long single-task
 * guides (SEO, PWA, performance, accessibility, migrating from React, reporting a problem) and every component page are summaries.
 */
export const CORE_PAGES: readonly string[] = [
	"index",
	ENTRY_PAGES.install,
	"getting-started/sveltekit-setup",
	"getting-started/command-line",
	ENTRY_PAGES.recipes,
	ENTRY_PAGES.choosing,
	ENTRY_PAGES.workarounds,
	"getting-started/theming",
	"getting-started/mobile",
	"getting-started/i18n",
	ENTRY_PAGES.aiAgents,
	"layout/layout-primitives",
];

/**
 * The props tables of a page as one line each: `**Props:** \`a\`, \`b\``. Types, defaults and descriptions are in the
 * page's own file and in get_component.
 */
export function propsSummary(markdown: string): string {
	// A full table per page outgrew the cap (#989).
	return markdown
		.split(/\n(?=### )/)
		.filter((block) => /^### [^\n]*\n\n\| Prop \|/.test(block))
		.map((block) => {
			const names = block
				.split("\n")
				.filter((line) => line.startsWith("|") && !/^\|\s*(Prop|-)/.test(line))
				.map((line) => line.split(/(?<!\\)\|/)[1]?.trim())
				.filter(Boolean);
			return `**Props:** ${names.join(", ")}`;
		})
		.join("\n");
}

/**
 * What a concept page contributes to llms-full.txt: its definition (the text before the first `## `) and the
 * sections an agent acts on, in page order: the contract and the paste-in prompt. The evidence, anti-patterns,
 * checklist, demos, limits and references stay in the page's own file (linked from the section), so a concept
 * costs about 3 KB and the file stays under its cap as concepts are added.
 */
export const CONCEPT_DIGEST_SECTIONS: readonly string[] = ["The contract", "Prompt for your AI"];

/** The digest of a concept page's markdown: the lead and the `CONCEPT_DIGEST_SECTIONS`. */
export function conceptDigest(markdown: string): string {
	const [lead, ...sections] = markdown.split(/\n(?=## )/);
	const keep = sections.filter((s) =>
		CONCEPT_DIGEST_SECTIONS.includes(s.match(/^## (.+)$/m)?.[1]?.trim() ?? "")
	);
	return [lead, ...keep].join("\n\n").trim();
}

/** A group's page that is only its list of pages: this file holds every one of them already (#2800). */
export const isListing = (body: string): boolean =>
	body
		.split("\n")
		.every((line) => !line.trim() || line.startsWith("## ") || line.startsWith("- ["));

export function buildLlmsFull(opts: { site: string; docs: LlmsFullDoc[] }): string {
	const parts = [
		"# CodeAtlas UI: full documentation",
		"",
		`> Open-source Svelte 5 component library (\`@codeatlasdev/ui\`). Index: ${opts.site}/llms.txt`,
		"",
		`Docs paths are relative to ${opts.site}.`,
		"",
	];
	for (const d of opts.docs) {
		if (isListing(d.body)) continue;
		const markdown = mdxToMarkdown(d.body);
		const props =
			CORE_PAGES.includes(d.slug) || d.group === "Concepts" ? "" : propsSummary(markdown);
		parts.push(
			"---",
			"",
			`# ${d.title}`,
			"",
			// One line: the docs path (base stated once above) and the absolute file an agent fetches (#944).
			`Group: ${d.group}. Docs: ${d.url} · Full page with demos: ${opts.site}${llmsPagePath(d.slug)}`,
			"",
			d.description,
			"",
			CORE_PAGES.includes(d.slug)
				? markdown
				: d.group === "Concepts"
					? conceptDigest(markdown)
					: props,
			""
		);
	}
	parts.push("---", "", CONSUMER_GUIDE.trim(), "");
	return parts.join("\n");
}
