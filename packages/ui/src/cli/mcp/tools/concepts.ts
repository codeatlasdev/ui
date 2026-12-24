/** ca-ui-mcp tools: list_concepts, get_concept, search_terms, get_term, get_reference. */
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { ManifestGuide } from "../../../../scripts/build-manifest.ts";
import { didYouMean, squash } from "../../names.ts";
import { guides, atlas, noAtlas, text, fail } from "../data.ts";
import { args } from "../input.ts";

export function registerConceptsTools(server: McpServer): void {
	/** The Concepts docs group: pages whose claims about users carry a strength label, a scope and a review date. */
	const concepts = guides.filter((g) => g.group === "Concepts" && g.slug !== "concepts/index");
	const conceptId = (g: ManifestGuide) => g.slug.replace(/^concepts\//, "");
	const reviewedOf = (g: ManifestGuide) =>
		g.markdown.match(/Last reviewed (\d{4}-\d{2}-\d{2})\./)?.[1];

	server.registerTool(
		"list_concepts",
		{
			description:
				"List the concept pages (why interfaces are built a certain way): id, title, last-reviewed date and what each covers. Each claim in a concept carries a strength label (established, supported, preliminary, practice, heuristic), its scope and its sources. Read `evidence` first for the rules. Get one with get_concept.",
			inputSchema: args({}),
		},
		() =>
			text(
				concepts
					.map(
						(g) =>
							`- ${conceptId(g)}: ${g.title}${reviewedOf(g) ? ` (reviewed ${reviewedOf(g)})` : ""}. ${g.description}`
					)
					.join("\n") || "No concepts in this build."
			)
	);

	server.registerTool(
		"get_concept",
		{
			description:
				"One concept page as markdown with its definition, evidence claims (strength label, sources, scope), the contract, library implementation, anti-patterns, checklist, a prompt for your AI, limits with the last-reviewed date, and references with what each does not support. `id` is from list_concepts (viewport, evidence).",
			inputSchema: args({ id: z.string() }),
		},
		({ id }) => {
			const n = squash(id.replace(/^concepts\//, ""));
			const hit =
				concepts.find((g) => squash(conceptId(g)) === n) ??
				concepts.find((g) => squash(g.title) === n);
			if (!hit)
				return fail(
					`No concept "${id}". Concepts: ${concepts.map(conceptId).join(", ") || "none in this build"}.`
				);
			return text(`# ${hit.title}\n\n${hit.description}\n\n${hit.markdown}`);
		}
	);

	server.registerTool(
		"search_terms",
		{
			description:
				"Search the design atlas: 269 terms for aesthetics, layouts, interaction patterns and design-system languages. Matches term, category, definition, traits and sectors (every word of the query must match). Returns one line per term with its status and the three 1-5 scales, which are heuristic editorial judgements, not study results. Use get_term for the full entry.",
			inputSchema: args({ query: z.string().optional(), category: z.string().optional() }),
		},
		({ query, category }) => {
			if (!atlas) return fail(noAtlas);
			const words = (query ?? "").toLowerCase().split(/\s+/).filter(Boolean);
			const cat = category ? squash(category) : "";
			const hits = atlas.terms.filter(
				(t) => (!cat || squash(t.category) === cat) && words.every((w) => t.search.includes(w))
			);
			if (!hits.length)
				return fail(
					`No atlas term matches "${query ?? ""}"${category ? ` in "${category}"` : ""}. Categories: ${[...new Set(atlas.terms.map((t) => t.category))].join(", ")}.`
				);
			return text(
				`${hits.length} of ${atlas.terms.length} terms${hits.length > 40 ? " (first 40)" : ""}:\n${hits
					.slice(0, 40)
					.map((t) => t.line)
					.join("\n")}`
			);
		}
	);

	server.registerTool(
		"get_term",
		{
			description:
				"One design atlas term as markdown: definition, traits, when to use it and when not, UX risk and mitigation, evidence with what the sources do not support, the limits, the heuristic scales, our design-style recipes and a prompt for your AI. `id` is DS001 to DS269, a slug (swiss-style) or the term's name.",
			inputSchema: args({ id: z.string() }),
		},
		({ id }) => {
			if (!atlas) return fail(noAtlas);
			const n = squash(id);
			const hit = atlas.terms.find(
				(t) =>
					t.id.toLowerCase() === id.trim().toLowerCase() ||
					squash(t.slug) === n ||
					squash(t.term) === n
			);
			if (!hit) {
				const { terms } = atlas;
				const label = (real: string) => {
					const t = terms.find((t) => t.term === real || t.slug === real);
					return `${t?.id} ${t?.term}`;
				};
				const names = terms.flatMap((t) => [t.term, t.slug]);
				const near = didYouMean(id, names, label) || " Use search_terms.";
				return fail(`No atlas term "${id}".${near}`);
			}
			return text(hit.text);
		}
	);

	server.registerTool(
		"get_reference",
		{
			description:
				"One verified source behind the atlas and the concept pages (ids E01-E22, N, W, M, D): citation, kind, strength label, what it supports, what it does not support, the date it was opened and the wording read. Without `id`, lists every source.",
			inputSchema: args({ id: z.string().optional() }),
		},
		({ id }) => {
			if (!atlas) return fail(noAtlas);
			if (!id)
				return text(
					atlas.references
						.map((r) => {
							const [head] = r.text.split("\n");
							return `- ${head.replace(/^# /, "")}`;
						})
						.join("\n")
				);
			const hit = atlas.references.find((r) => r.id.toLowerCase() === id.trim().toLowerCase());
			return hit
				? text(hit.text)
				: fail(`No reference "${id}". Call get_reference without an id to list them.`);
		}
	);
}
