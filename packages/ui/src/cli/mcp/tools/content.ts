/** ca-ui-mcp tools: get_style, get_release, get_issue_fix, get_rules. */
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { rules, TOPICS } from "../../../lib/rules/all.ts";
import type { Rule } from "../../../lib/rules/types.ts";
import { REPO_URL } from "../../agent-guide.ts";
import { fixesOf, installedVersion } from "../../issue-fixes.ts";
import { squash } from "../../names.ts";
import { styles, noStyles, releases, noReleases, text, fail } from "../data.ts";
import { args } from "../input.ts";

export function registerContentTools(server: McpServer): void {
	server.registerTool(
		"get_style",
		{
			description:
				'A design style of the library as markdown: where it comes from, its traits (type, colour, shape, depth, motion), do and don\'t, accessibility pitfalls with their sources and strength labels, where it fits, the `designStyle("<id>")` ThemeOptions recipe and a prompt. `name` is the style id or title (swiss, editorial, brutalism, sketchbook, glassmorphism, terminal; case-insensitive, forgives spaces and dashes). Without `name`, returns the digest of every style. A recipe is a proposal, not a measurement, and no claim says a style performs better.',
			inputSchema: args({ name: z.string().optional() }),
		},
		({ name }) => {
			// An imported binding is not narrowed inside the callbacks below: read it once.
			const file = styles;
			if (!file) return fail(noStyles);
			if (!name) return text(file.index);
			const n = squash(name);
			const ids = Object.keys(file.styles);
			const hit =
				ids.find((id) => squash(id) === n || squash(file.names[id] ?? "") === n) ??
				ids.find((id) => squash(id).includes(n) || squash(file.names[id] ?? "").includes(n));
			if (!hit) return fail(`No style "${name}". Styles: ${ids.join(", ")}.`);
			return text(file.styles[hit] ?? "");
		}
	);

	server.registerTool(
		"get_release",
		{
			description:
				"A release of @codeatlasdev/ui as markdown: what changed and why, the headline numbers with the conditions each was measured under, the behaviour changes to check after upgrading, the upgrade command and every merged change grouped by area with its pull request and issue. `version` is `4.6.0` (a leading `v` is accepted). Without `version`, returns the digest of every release, newest first. Call it before upgrading, to know what moves. For breaking changes across majors use get_migration.",
			inputSchema: args({ version: z.string().optional() }),
		},
		({ version }) => {
			if (!releases) return fail(noReleases);
			if (!version) return text(releases.index);
			const v = version
				.trim()
				.replace(/^v/i, "")
				.replace(/^@codeatlasdev\/ui@/, "");
			const hit = releases.releases[v];
			return hit
				? text(hit)
				: fail(`No release "${version}". Releases: ${releases.versions.join(", ")}.`);
		}
	);

	server.registerTool(
		"get_issue_fix",
		{
			description:
				"Which release fixed an issue of codeatlasdev/ui and what its notes say to use instead: the way to remove a `ca-ui-workaround(#<n>)` after an update. Answers from the installed notes, offline; asks the site only for a newer release.",
			inputSchema: args({ issue: z.number().int().positive() }),
		},
		async ({ issue }) => {
			if (!releases) return fail(noReleases);
			const { found, versions, complete } = await fixesOf([issue], releases, fetch);
			const fix = found.get(issue);
			const installed = installedVersion(process.cwd());
			if (fix)
				return text(
					[
						`#${issue} is in ${fix.releasedIn}${installed ? ` (this project has ${installed})` : ""}.`,
						...fix.notes,
					].join("\n\n")
				);
			return text(
				`No release up to ${versions[0]} cites #${issue}${complete ? "" : " (newer ones could not be read)"}: not released yet, or closed without a change. ${REPO_URL}/issues/${issue}`
			);
		}
	);

	/** A rule as an agent reads it: what it checks, why, and the fix, with how well it is backed. */
	const ruleText = (r: Rule) =>
		[
			`## \`${r.id}\`: ${r.title}`,
			`Severity: ${r.severity}. Checkable by: ${r.checkable}. Strength: ${r.strength}${r.sources.length ? ` (sources: ${r.sources.join(", ")})` : ""}.${r.detector ? ` Detector: ${r.detector}.` : ""}${r.lint ? ` Lint: ${r.lint}.` : ""}${r.scope ? ` Applies to: ${r.scope}.` : ""}`,
			`Check: ${r.check}`,
			`Why: ${r.why}`,
			`Fix: ${r.fix}`,
		].join("\n");

	server.registerTool(
		"get_rules",
		{
			description:
				"The interface rules of the library, from the one registry that also feeds the linters, the detectors and the audit: for each, what it checks, why, the fix (the component, prop or token), how well it is backed (standard, guideline, empirical, practice or heuristic, with the source ids) and what can decide it (a DOM detector, a static check, a lint rule, a person). `id` returns one rule (a finding's `rule`); `query` searches ids, titles, checks, reasons and fixes (`focus`, `padding`, `contrast`); with neither, lists every rule by topic. Use it when a finding names a rule and you need its reason, or before you write a screen to know what will be checked.",
			inputSchema: args({ id: z.string().optional(), query: z.string().optional() }),
		},
		({ id, query }) => {
			if (id) {
				const r = rules.find((x) => squash(x.id) === squash(id));
				if (r) return text(ruleText(r));
				const near = rules.filter((x) => squash(x.id).includes(squash(id))).map((x) => x.id);
				return fail(
					`No rule "${id}".${near.length ? ` Did you mean: ${near.join(", ")}?` : " get_rules without arguments lists them all."}`
				);
			}
			if (query) {
				const words = query.toLowerCase().split(/\s+/).filter(Boolean);
				const hits = rules.filter((r) => {
					const hay = `${r.id} ${r.title} ${r.check} ${r.why} ${r.fix}`.toLowerCase();
					return words.every((w) => hay.includes(w));
				});
				if (!hits.length)
					return fail(`No rule matches "${query}". get_rules without arguments lists them all.`);
				return text(
					hits.length <= 5
						? hits.map(ruleText).join("\n\n")
						: `${hits.length} rules match "${query}" (get_rules with an id gives the reason and the fix):\n${hits.map((r) => `- ${r.id}: ${r.title}`).join("\n")}`
				);
			}
			return text(
				`${rules.length} rules; get_rules with an id gives the reason and the fix.\n\n${TOPICS.map((t) => `## ${t.title}\n${t.rules.map((r) => `- ${r.id}: ${r.title}`).join("\n")}`).join("\n\n")}`
			);
		}
	);
}
