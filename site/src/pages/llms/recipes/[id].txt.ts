import type { GetStaticPaths } from "astro";
import { demoSource } from "~/lib/demo-source";
import { loadDocs } from "~/lib/docs";
import { buildLlmsRecipe } from "../../../../../packages/ui/scripts/ai-entry";
import { demoSources, mdxToMarkdown } from "../../../../../packages/ui/scripts/mdx-to-markdown";
import { collectRecipes, type Recipe } from "../../../../../packages/ui/scripts/recipes";
import { SITE } from "../../../../../packages/ui/src/cli/agent-guide.ts";

/** `/llms/recipes/<id>.txt`: one section of a recipe page, so an agent can fetch it without anchors. */
export const getStaticPaths = (async () => {
	const { entries } = await loadDocs();
	const recipes = collectRecipes((slug) => {
		const body = entries.find((e) => e.id === slug)?.body;
		return body === undefined ? undefined : mdxToMarkdown(body, demoSources(body, demoSource));
	});
	return recipes.map((recipe) => ({ params: { id: recipe.id }, props: { recipe } }));
}) satisfies GetStaticPaths;

export function GET({ props }: { props: { recipe: Recipe } }) {
	return new Response(buildLlmsRecipe({ site: SITE, recipe: props.recipe }), {
		headers: { "content-type": "text/plain; charset=utf-8" },
	});
}
