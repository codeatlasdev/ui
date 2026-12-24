/** ca-ui-mcp tools: get_recipe, list_components, get_component, get_export. */
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { ALSO_CALLED } from "../../check/import-fix.ts";
import { demos, fail, manifest, recipes, text } from "../data.ts";
import { args, didYouMean, squash } from "../input.ts";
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
				"List every @codeatlasdev/ui component with its import path and a one-line description. Optional `query` filters by name or description.",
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
			return text(
				rows.length
					? rows.join("\n")
					: `No component matches "${query}".${didYouMean(query ?? "", componentNames)}`
			);
		}
	);

	server.registerTool(
		"get_component",
		{
			description:
				"Full API of one component: import path, props (type, default, bindable, docs), snippets and `styling` (stable ca-* parts, scoped variables, data attributes; see list_parts). A deprecated component carries a `deprecated` field with its replacement. Name is case-insensitive.",
			inputSchema: args({ name: z.string() }),
		},
		({ name }) => {
			const wanted =
				Object.entries(ALSO_CALLED).find(([also]) => squash(also) === squash(name))?.[1] ?? name;
			const hits = manifest.components.filter((c) => squash(c.name) === squash(wanted));
			if (!hits.length) {
				const other = manifest.exports.some((e) => squash(e.name) === squash(name));
				return fail(
					`No component "${name}".${other ? " It is not a component: use get_export." : didYouMean(name, componentNames)}`
				);
			}
			return text(JSON.stringify(hits.length === 1 ? hits[0] : hits, null, 2));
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
			const hits = manifest.exports.filter((e) => squash(e.name) === squash(name));
			if (!hits.length) {
				const names = manifest.exports.map((e) => e.name);
				const withImport = (real: string) =>
					`${real} (${manifest.exports.find((e) => e.name === real)?.import})`;
				return fail(
					componentNames.some((c) => squash(c) === squash(name))
						? `No export "${name}". It is a component: use get_component.`
						: `No export "${name}".${didYouMean(name, names, withImport)} For components use get_component.`
				);
			}
			return text(JSON.stringify(hits.length === 1 ? hits[0] : hits, null, 2));
		}
	);
}
