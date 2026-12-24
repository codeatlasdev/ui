/** ca-ui-mcp tools: search_ui, list_facets, get_related. */
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
	chipCounts,
	FILTER_FACETS,
	type FilterFacet,
	type Filters,
	relatedEntries,
	searchIndex,
} from "../../../../scripts/index-search.ts";
import { hitLine, searchCapability } from "../../capability-search.ts";
import { entries, manifest, noDemos, text, fail } from "../data.ts";
import { args, demoId } from "../input.ts";

export function registerSearchTools(server: McpServer): void {
	const entryLine = (e: (typeof entries)[number]) =>
		`#${e.id} ${e.title} — ${e.kind}/${e.subtype} — ${e.summary}`;

	server.registerTool(
		"search_ui",
		{
			description:
				"Search the gallery index: words (title, summary, aliases, components) plus facet filters. Several values of one facet are alternatives, different facets all apply. Facets: kind, subtype (`kind/subtype`), style, motion, interaction, layout, colorMode, density, tech, cost, component. Call list_facets for the values that exist. Returns `#id title — kind/subtype — summary`, best match first. Fetch the source with get_demo.",
			inputSchema: args({
				query: z.string().default(""),
				filters: z.partialRecord(z.enum(FILTER_FACETS), z.array(z.string())).default({}),
				limit: z.number().int().min(1).max(50).default(10),
			}),
		},
		({ query, filters, limit }) => {
			const hits = searchIndex(entries, { query, filters: filters as Filters });
			// The components that cover the words come first: a demo shows one, the prop is what was asked for (#2439).
			const covering = query ? searchCapability(manifest, query, 3) : [];
			const components = covering.length ? `Components:\n${covering.map(hitLine).join("\n")}` : "";
			if (!hits.length) {
				if (components) return text(components);
				const none = entries.length
					? "No entry matches. list_components lists every component."
					: noDemos;
				return fail(none);
			}
			const shown = hits.slice(0, limit).map(entryLine);
			const found = `${hits.length} match${hits.length === 1 ? "" : "es"}\n${shown.join("\n")}`;
			return text(components ? `${components}\n\n${found}` : found);
		}
	);

	server.registerTool(
		"list_facets",
		{
			description:
				"Every filter facet of the gallery index with its values and entry counts, for search_ui. Pass a query or filters to get the counts for that selection (a facet's own choice is ignored, so its siblings stay listed). A value with count 0 would match nothing.",
			inputSchema: args({
				query: z.string().default(""),
				filters: z.partialRecord(z.enum(FILTER_FACETS), z.array(z.string())).default({}),
			}),
		},
		({ query, filters }) => {
			if (!entries.length) return fail(noDemos);
			const counts = chipCounts(entries, { query, filters: filters as Filters });
			return text(
				(FILTER_FACETS as readonly FilterFacet[])
					.filter((f) => Object.keys(counts[f]).length)
					.map(
						(f) =>
							`${f}: ${Object.entries(counts[f])
								.sort(([a], [b]) => a.localeCompare(b))
								.map(([v, n]) => `${v} (${n})`)
								.join(", ")}`
					)
					.join("\n")
			);
		}
	);

	server.registerTool(
		"get_related",
		{
			description:
				"Entries related to a numbered demo: the ones its sidecar names first, then those sharing its subtype, styles and components. Ids as `12`, `012` or `#012`. Returns `#id title — kind/subtype — summary`.",
			inputSchema: args({ id: z.string(), limit: z.number().int().min(1).max(20).default(8) }),
		},
		({ id, limit }) => {
			const want = entries.find((e) => e.id === demoId(id));
			if (!want) return fail(entries.length ? `Unknown demo id "${id}"; use search_ui.` : noDemos);
			const rel = relatedEntries(entries, want.id, limit);
			return rel.length
				? text(rel.map(entryLine).join("\n"))
				: fail(`No related entries for #${want.id}.`);
		}
	);
}
