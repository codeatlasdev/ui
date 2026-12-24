import manifest from "@codeatlasdev/ui/components.json";
import requests from "~/data/not-provided.json";
import { CATALOG } from "~/demos/catalog";
import { demoSource } from "~/lib/demo-source";
import { loadDocs } from "~/lib/docs";
import { docHref, GROUPS } from "~/lib/nav";
import pkg from "../../../packages/ui/package.json";
import { buildLlmsIndex } from "../../../packages/ui/scripts/ai-entry";
import { demoSources, mdxToMarkdown } from "../../../packages/ui/scripts/mdx-to-markdown";
import { collectRecipes } from "../../../packages/ui/scripts/recipes";
import { SITE } from "../../../packages/ui/src/cli/agent-guide.ts";
import { groupRequests } from "../../../scripts/release/not-provided.ts";

export async function GET() {
	const { entries, flat } = await loadDocs();
	const recipes = collectRecipes((slug) => {
		const body = entries.find((e) => e.id === slug)?.body;
		return body === undefined ? undefined : mdxToMarkdown(body, demoSources(body, demoSource));
	});
	const { missing, additions } = groupRequests(
		requests,
		manifest.components.map((c) => c.name)
	);
	const text = buildLlmsIndex({
		docs: flat.map((d) => ({
			slug: d.slug,
			title: d.title,
			description: d.description,
			group: d.group,
		})),
		recipes,
		groups: GROUPS,
		href: (slug) => `${SITE}${docHref(slug)}`,
		version: pkg.version,
		counts: { demos: CATALOG.length },
		notProvided: missing,
		additions,
	});
	return new Response(text, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
