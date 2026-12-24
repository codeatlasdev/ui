/** ca-ui-mcp tools: get_recipe, list_components, get_component, get_export. */
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { searchCapability, hitLine } from "../../capability-search.ts";
import { lookupComponent, lookupExport } from "../../lookup.ts";
import { didYouMean, squash } from "../../names.ts";
import { demos, fail, manifest, recipes, text } from "../data.ts";
import { args } from "../input.ts";
import { findRecipes, recipePages } from "../recipe-match.ts";

const componentNames = manifest.components.map((c) => c.name);
const pages = recipePages(recipes, demos);
const line = (p: (typeof pages)[number]) => `- ${p.id}: ${p.use ?? p.title}`;
const TEMPLATES =
	"Whole screens, ready to write into the app: `bunx @codeatlasdev/ui template` lists them, `bunx @codeatlasdev/ui template <name> --write` writes one.";

export function registerCatalogTools(server: McpServer): void {
	server.registerTool(
		"get_recipe",
		{
			description:
				'Complete copy-pasteable page for a screen type: app shell, list, record, form, wizard, board, inbox, settings, auth pages, dashboard, landing page, theming. Call it first when asked to build a screen, then change only data, copy and theme. `name` is a recipe id or a few plain words in English or Portuguese ("record detail with edit", "tela de pedidos com filtros"); when two fit as well it lists them to pick from. Without `name`, lists the recipes.',
			inputSchema: args({ name: z.string().optional() }),
		},
		({ name }) => {
			if (!recipes.length) return fail("No recipes in this build (dist/recipes.json is missing).");
			if (!name) return text(`${pages.map(line).join("\n")}\n\n${TEMPLATES}`);
			const { hits, clear } = findRecipes(name, pages);
			const [hit, ...others] = hits;
			if (!hit) return fail(`No recipe "${name}". Recipes:\n${pages.map(line).join("\n")}`);
			if (!clear)
				return text(
					`More than one recipe fits "${name}". Call get_recipe with one id:\n${hits.slice(0, 5).map(line).join("\n")}`
				);
			const also = others.slice(0, 3).map(line).join("\n");
			return text(
				`# ${hit.title}\n\n${hit.markdown}${also ? `\n\nAlso close to "${name}":\n${also}` : ""}\n\n${TEMPLATES}`
			);
		}
	);

	server.registerTool(
		"list_components",
		{
			description:
				"List every @codeatlasdev/ui component with its import path and a one-line description. Optional `query` filters by name or description, else by what it does (prop and snippet names, names from other kits), exports included.",
			inputSchema: args({ query: z.string().optional() }),
		},
		({ query }) => {
			const q = query ? squash(query) : "";
			const rows = manifest.components
				.filter((c) => !q || squash(c.name).includes(q) || squash(c.description ?? "").includes(q))
				.map(
					(c) =>
						`- ${c.name} (${c.import})${c.deprecated ? ` DEPRECATED: ${c.deprecated}` : c.description ? `: ${c.description}` : ""}`
				);
			if (rows.length) return text(rows.join("\n"));
			const hits = searchCapability(manifest, query ?? "");
			return text(
				hits.length
					? hits.map(hitLine).join("\n")
					: `No component matches "${query}".${didYouMean(query ?? "", componentNames)}`
			);
		}
	);

	server.registerTool(
		"get_component",
		{
			description:
				"Full API of one component: import path, props (type, default, bindable, docs), `snippets` (listed apart from `props`: what goes between the tags), `methods` (called through `bind:this`), `requires` (tokens a host without the library's stylesheet sets) and `styling` (stable ca-* parts, scoped variables, data attributes; see list_parts). A deprecated component carries a `deprecated` field with its replacement. Name is case-insensitive.",
			inputSchema: args({ name: z.string() }),
		},
		({ name }) => {
			const answer = lookupComponent(manifest, name);
			return answer.ok ? text(answer.text) : fail(answer.text);
		}
	);

	server.registerTool(
		"get_export",
		{
			description:
				"Signature, summary and usage example of a non-component export: function, store, constant or type (setLocale, toast, caErrorPlugin from /vite, createErrorHandler and nativeFeel from /kit, primeKeyboard from /actions, defineTheme, useForm...). Name is case-insensitive. Without `name`, lists every export with its import path.",
			inputSchema: args({ name: z.string().optional() }),
		},
		({ name }) => {
			if (!name)
				return text(manifest.exports.map((e) => `- ${e.name} (${e.import}, ${e.kind})`).join("\n"));
			const answer = lookupExport(manifest, name);
			return answer.ok ? text(answer.text) : fail(answer.text);
		}
	);
}
