// The recipes of the docs: one per `## ` section of a recipes page. llms.txt links them, `/llms/recipes/<id>.txt` and the
// MCP `get_recipe` tool serve them.
import { slugOf } from "../../../site/src/lib/heading-ids.ts";
import { ENTRY_PAGES } from "../src/cli/agent-guide.ts";

export interface Recipe {
	/** Anchor on the recipes page: `app-shell`. */
	id: string;
	title: string;
	/** Complete example (first fenced block of the section), `undefined` for a section without one. */
	example?: string;
	/** Markdown of the whole section, heading excluded. */
	markdown: string;
	/** Docs slug of the page the recipe lives on. */
	page: string;
}

/** The pages that hold recipes (one `## ` section each): the main one, which llms-full.txt has in full, and the niche ones. */
export const RECIPE_PAGES: readonly string[] = [
	ENTRY_PAGES.recipes,
	"getting-started/customers-page-recipe",
	"getting-started/admin-list-recipe",
	"getting-started/map-page-recipe",
	"getting-started/sign-up-recipe",
	"getting-started/record-edit-recipe",
	"getting-started/wizard-settings-recipe",
	"getting-started/landing-page-recipe",
	"getting-started/invite-page-recipe",
	"getting-started/spa-recipe",
	"getting-started/team-chat-recipe",
	"getting-started/agent-chat-recipe",
	"getting-started/community-app-shell-recipe",
];

/** The section of a recipes page with the files its recipes share: not a recipe itself. */
const SHARED_SECTION = "Shared files";

/** Every recipe of `RECIPE_PAGES`, given the markdown of a page by its slug. */
export const collectRecipes = (markdownOf: (slug: string) => string | undefined): Recipe[] =>
	RECIPE_PAGES.flatMap((slug) => {
		const markdown = markdownOf(slug);
		return markdown ? parseRecipes(markdown, slug) : [];
	});

/**
 * Splits the markdown of the recipes page into one recipe per `## ` section that carries a fenced example.
 * The intro and the closing "does not fit" section have no example and are not recipes.
 */
export function parseRecipes(markdown: string, page: string = ENTRY_PAGES.recipes): Recipe[] {
	const out: Recipe[] = [];
	let inFence = false;
	let cur: { title: string; lines: string[] } | undefined;
	// The files several recipes import: a reader of one recipe (`get_recipe`, its `.txt`) gets them with it.
	let shared = "";
	const flush = () => {
		if (!cur) return;
		const body = cur.lines.join("\n").trim();
		if (cur.title === SHARED_SECTION) {
			shared = body;
			cur = undefined;
			return;
		}
		// The example is the route file: the first svelte fence. A recipe may lead with a `ts` fence
		// (its `src/lib/messages.ts`), which is not the screen.
		const fence =
			body.match(/```svelte[^\n]*\n([\s\S]*?)\n```/) ?? body.match(/```[a-z]*\n([\s\S]*?)\n```/);
		if (fence)
			out.push({
				id: slugOf(cur.title),
				title: cur.title,
				example: fence[1],
				markdown:
					shared && /#lib\/(messages|tones)\.ts/.test(body)
						? `${body}\n\n### ${SHARED_SECTION}\n\n${shared}`
						: body,
				page,
			});
		cur = undefined;
	};
	for (const line of markdown.split("\n")) {
		if (/^\s*```/.test(line)) inFence = !inFence;
		const h = !inFence && line.match(/^## (.+)$/);
		if (h) {
			flush();
			cur = { title: h[1].trim(), lines: [] };
		} else cur?.lines.push(line);
	}
	flush();
	return out;
}
