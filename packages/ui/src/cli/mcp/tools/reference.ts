/** ca-ui-mcp tools: search_tokens, list_surfaces, get_guide. */
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { didYouMean, squash } from "../../names.ts";
import { tokens, guides, surfaces, text, fail } from "../data.ts";
import { args } from "../input.ts";

export function registerReferenceTools(server: McpServer): void {
	server.registerTool(
		"search_tokens",
		{
			description:
				"Search --ca-* design tokens (colors, spacing, radius, z-index, motion, viewport) by name, value, section or kind (color, length, font, font-family, number, shadow, filter, duration, easing, image). Returns name, kind, light value, dark value, and the contrast pair of a colour role. Only the public tokens a theme may set (defineTheme aliases, overrides, your CSS) unless internal is true: the rest are per-material and per-component locals the stylesheets compute.",
			inputSchema: args({ query: z.string(), internal: z.boolean().optional() }),
		},
		({ query, internal }) => {
			const q = query.toLowerCase();
			const rows = tokens
				.filter((t) => internal || t.public)
				.filter((t) =>
					[t.name, t.value, t.dark ?? "", t.group ?? "", t.kind ?? ""].some((f) =>
						f.toLowerCase().includes(q)
					)
				)
				.slice(0, 60)
				.map(
					(t) =>
						`${t.name}${t.public ? "" : " (internal)"}: ${t.value}${t.dark ? ` (dark: ${t.dark})` : ""}${t.kind ? `  <${t.kind}>` : ""}${t.group ? `  [${t.group}]` : ""}${t.contrast ? `  contrast ${t.contrast}` : ""}`
				);
			const names = tokens.filter((t) => internal || t.public).map((t) => t.name);
			return text(
				rows.length ? rows.join("\n") : `No token matches "${query}".${didYouMean(query, names)}`
			);
		}
	);

	/** Appended to every list_surfaces answer: which style a platform ends up with is not measured here. */
	const PLATFORM_NOTE =
		"Per-platform defaultStyle: the package default is solid (no blur). Blur needs backdrop-filter, which Tauri on Linux (WebKitGTK) and some Android WebViews may not render or may render slowly: " +
		"[INFERENCE: validate with feature detection] — check CSS.supports('backdrop-filter', 'blur(1px)') (or -webkit-backdrop-filter) at startup and set colorScheme.setStyle('solid') when it fails. " +
		"Surfaces already fall back to opaque tints when neither property is supported (@supports not in materials.css).";

	server.registerTool(
		"list_surfaces",
		{
			description:
				"List the surface styles, one knob of the theme (<html data-style>, colorScheme.setStyle, ThemeOptions.defaultStyle; the package default is solid, glass and frosted are opt-in): glass, frosted, solid, flat, outlined, neumorphic, clay, tonal, chrome. Each has its blur behaviour (full/reduced/none), the tokens it rewrites and the design recipes that default to it. Generated from the [data-style] selectors in materials.css. Optional query filters by id, description, token or recipe.",
			inputSchema: args({ query: z.string().optional() }),
		},
		({ query }) => {
			const q = query ? squash(query) : "";
			const hits = surfaces.filter(
				(s) =>
					!q ||
					[s.id, s.description ?? "", s.blur, ...s.tokens, ...s.recipes].some((f) =>
						squash(f).includes(q)
					)
			);
			if (!hits.length)
				return fail(
					`No surface style matches "${query}". Styles: ${surfaces.map((s) => s.id).join(", ")}.`
				);
			const rows = hits.map(
				(s) =>
					`${s.id}${s.packageDefault ? " (package default)" : ""}: blur ${s.blur}${s.recipes.length ? `; recipes: ${s.recipes.join(", ")}` : ""}\n  ${s.description ?? ""}\n  rewrites ${s.tokens.length} tokens${s.tokens.length ? `: ${s.tokens.join(", ")}` : " (none: it is the :root set)"}`
			);
			return text(`${rows.join("\n\n")}\n\n${PLATFORM_NOTE}`);
		}
	);

	server.registerTool(
		"get_guide",
		{
			description:
				"Documentation page as markdown. `name` is a slug (inputs/button, getting-started/theming) or a title (Button, Theming). Without `name`, lists every guide.",
			inputSchema: args({ name: z.string().optional() }),
		},
		({ name }) => {
			if (!name)
				return text(
					guides
						.map((g) => `- ${g.slug}: ${g.title}${g.description ? ` (${g.description})` : ""}`)
						.join("\n")
				);
			const n = squash(name);
			const hit =
				guides.find((g) => squash(g.slug) === n) ??
				guides.find((g) => squash(g.title) === n) ??
				guides.find((g) => squash(g.slug).endsWith(n));
			if (!hit) {
				const near =
					didYouMean(name, [...guides.map((g) => g.slug), ...guides.map((g) => g.title)]) ||
					" Call get_guide without a name to list them.";
				return fail(`No guide "${name}".${near}`);
			}
			return text(`# ${hit.title}\n\n${hit.description}\n\n${hit.markdown}`);
		}
	);
}
