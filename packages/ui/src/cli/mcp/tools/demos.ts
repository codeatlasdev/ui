import { readFileSync } from "node:fs";
import { join } from "node:path";
/** ca-ui-mcp tools: search_demos, get_demo. */
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { API_DIR, API_PATHS } from "../../agent-guide.ts";
import { didYouMean, squash } from "../../names.ts";
import { DIST, demos, noDemos, text, fail } from "../data.ts";
import { args, demoId } from "../input.ts";

export function registerDemosTools(server: McpServer): void {
	server.registerTool(
		"search_demos",
		{
			description:
				"Find numbered demos (#NNN) of the gallery by words in motion names (a name or an alias, in any language), title, summary, tags or component names. Names rank first. Returns `#id title — group/page — summary — components`. Fetch the source with get_demo.",
			inputSchema: args({
				query: z.string(),
				group: z.string().optional(),
				limit: z.number().int().max(50).default(10),
			}),
		},
		({ query, group, limit }) => {
			const words = query.split(/\s+/).map(squash).filter(Boolean);
			const whole = squash(query);
			const hits = demos
				.filter((d) => !group || d.group === group)
				.map((d) => {
					const hay = squash([d.title, d.summary, ...d.tags, ...d.components, d.page].join(" "));
					const names = (d.names ?? []).map(squash);
					// Motion names rank before everything else: an exact name or alias, then a partial one.
					const nameScore =
						whole && names.includes(whole)
							? 1000
							: whole && names.some((n) => n.includes(whole) || whole.includes(n))
								? 500
								: words.some((w) => names.some((n) => n.includes(w)))
									? 100
									: 0;
					return { d, score: nameScore + words.filter((w) => hay.includes(w)).length };
				})
				.filter((h) => h.score > 0)
				.sort((a, b) => b.score - a.score)
				.slice(0, limit);
			if (!hits.length) {
				const components = [...new Set(demos.flatMap((d) => d.components))];
				return fail(
					demos.length ? `No demo matches "${query}".${didYouMean(query, components)}` : noDemos
				);
			}
			return text(
				hits
					.map(
						({ d }) =>
							`#${d.id} ${d.title} — ${d.group}/${d.page} — ${d.summary} — ${d.components.join(", ")}`
					)
					.join("\n")
			);
		}
	);

	server.registerTool(
		"get_demo",
		{
			description:
				"Reference source of up to 8 numbered demos: license line, header (what it shows, spec, needs, components, live link) and the raw .svelte. Ids as `12`, `012`, `#012` or a docs URL ending `#<slug>`. Keep the first comment line when porting.",
			inputSchema: args({ ids: z.array(z.string()).min(1).max(8) }),
		},
		({ ids }) => {
			const out: string[] = [];
			for (const raw of ids) {
				const id = demoId(raw);
				const hit = id
					? demos.find((d) => d.id === id)
					: demos.find((d) => raw.endsWith(d.demo.slice(d.demo.indexOf("/docs/"))));
				if (!hit)
					return fail(demos.length ? `Unknown demo id "${raw}"; use search_demos.` : noDemos);
				out.push(readFileSync(join(DIST, API_DIR, API_PATHS.demoSource(hit.id)), "utf8"));
			}
			return text(out.join("\n\n---\n\n"));
		}
	);
}
