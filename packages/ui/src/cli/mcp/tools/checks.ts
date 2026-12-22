/** ca-ui-mcp tools: check_svelte, search_issues, report_issue, audit_screen. */
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { OPT_IN_DETECTORS } from "../../../lib/testing/detectors/opt-in.ts";
import { auditScreen } from "../../audit/agent.ts";
import type { Catalog } from "../../check/catalog.ts";
import { searchIssues } from "../../issues-search.ts";
import { buildReport } from "../../report.ts";
import { DIST, manifest, partsFile, text, fail } from "../data.ts";
import { args } from "../input.ts";

/** The static check's view of the library, built from the manifests on the first `check_svelte` call. */
let checkCatalog: Catalog | undefined;

export function registerChecksTools(server: McpServer): void {
	server.registerTool(
		"check_svelte",
		{
			description:
				"Static check of a Svelte file against the library, no browser, in milliseconds: a component or name imported from @codeatlasdev/ui that does not exist, a prop the component does not have (with the nearest real name), an import that reaches into the package's files, app CSS on a `.ca-*` class that is not a stable part, plus the lint rules (literal colors and sizes, inline styles, `:global(.ca-*)`, visible text not read from messages). Every finding has file:line:column, the rule id (get_rules explains it) and a fix that names the real API. Run it on every .svelte file you write or edit and fix only what it names; then check again. Pass `source` (the file's text; `file` names it for the report) or `path` (relative to the working directory). The rules of ui-guard.config.json in the working directory apply.",
			inputSchema: args({
				source: z.string().optional(),
				file: z.string().optional(),
				path: z.string().optional(),
			}),
		},
		async ({ source, file, path }) => {
			if ((source === undefined) === (path === undefined))
				return fail("Pass exactly one of `source` (the file's text) or `path`.");
			try {
				// Loaded on first use: the check reads the Svelte compiler, which a lookup-only session does not need.
				const [{ loadCatalog }, { checkSvelte }] = await Promise.all([
					import("../../check/load-catalog.ts"),
					import("../../check/tool.ts"),
				]);
				checkCatalog ??= loadCatalog(DIST);
				const answer = checkSvelte(
					path !== undefined ? { path } : { source: source as string, file },
					checkCatalog
				);
				return answer.ok ? text(answer.text) : fail(answer.text);
			} catch (e) {
				return fail(`Could not check: ${(e as Error).message}`);
			}
		}
	);

	server.registerTool(
		"search_issues",
		{
			description:
				"Open issues of codeatlasdev/ui that match `query` (a component, prop or symptom: `Combobox async`, `TreeView`): number, title, labels and link. Call it before report_issue and before writing a workaround: when the gap is already filed, comment on that issue and cite it in your `// ca-ui-workaround(#<n>)` marker. The only tool that needs the network; offline or rate-limited, it returns the GitHub search link instead.",
			inputSchema: args({ query: z.string().min(1) }),
		},
		async ({ query }) => text(await searchIssues(query))
	);

	server.registerTool(
		"report_issue",
		{
			description:
				"Draft a sanitized GitHub issue for codeatlasdev/ui when the library gets in your way (a bug, a missing component or prop, a migration gap, wrong docs). Write a documented workaround in the user's code first (`// ca-ui-workaround(#<n>): <why>`). Use neutral names only: never put project or company names, file paths, URLs, env, secrets, data or business logic in any field; give a minimal repro with generic names. Paths, URLs, emails, IPs, tokens, env assignments and foreign package scopes are redacted again here and listed in `redactions`. Returns the markdown body, a prefilled issue-form URL and a `gh issue create` command; it never posts. Show the user the body, then open the URL or run the command.",
			inputSchema: args({
				kind: z.enum(["bug", "missing", "migration-gap", "docs"]),
				title: z.string().min(1),
				component: z.string().optional(),
				expected: z.string().min(1),
				actual: z.string().min(1),
				repro: z.string().optional(),
				workaround: z.string().optional(),
				version: z.string().optional(),
			}),
		},
		(input) => {
			const r = buildReport(input, manifest.version);
			return text(
				[
					`Redactions applied: ${r.redactions.length ? r.redactions.join(", ") : "none"}`,
					`Title: ${r.title}`,
					`## Body\n\n${r.body}`,
					`## Open prefilled form\n\n${r.url}`,
					`## Or with the GitHub CLI\n\n${r.command}`,
				].join("\n\n")
			);
		}
	);

	server.registerTool(
		"audit_screen",
		{
			description:
				"Render a running page and judge it with the library's detectors: 320 px (reflow only), then 360, 390, 768, 1280 and 1920 px, light and dark, scrolled to the end. Returns, per defect, the rule id, what was measured, the fix and where it is (`file:line` in a dev build, else the selector), plus the paths of the top and end screenshots and of `report.json` (output over 6000 characters is cut between findings; the rest is in the file). A route that does not render (HTTP error, crash, timeout, blank) is reported as that and never critiqued. `url` is the dev server (`http://localhost:5173`); `routes` are paths on it (`/orders`; default: the url itself). Needs `playwright` and a Chromium in the project (`bun add -d playwright && bunx playwright install chromium`); one route takes about 10 s. Call it after `check_svelte`, fix only what it names, call it again; at most 3 rounds.",
			inputSchema: args({
				url: z
					.string()
					.url()
					.optional()
					.describe(
						"The dev server. Leave it out in an Atlas project: the URL of the running service of the app is used."
					),
				routes: z.array(z.string()).optional(),
				viewports: z.array(z.number().int().min(200).max(4000)).optional(),
				schemes: z
					.array(z.enum(["light", "dark"]))
					.min(1)
					.optional(),
				storageState: z
					.string()
					.optional()
					.describe(
						"A Playwright storage state file (path in the project) every page starts with: a signed-in session."
					),
				headers: z
					.record(z.string(), z.string())
					.optional()
					.describe(
						'Extra headers on every request, e.g. { "X-Forwarded-For": "10.0.0.1" } for a proxy.'
					),
				login: z
					.string()
					.optional()
					.describe(
						"A module (path in the project) whose default export async (page, { url }) signs in once before the routes."
					),
				runtimeAllow: z
					.array(z.string())
					.optional()
					.describe(
						"Runtime findings (uncaught error, console error or warning, failed request to the app) whose message contains one of these are not reported."
					),
				detectors: z
					.array(z.enum(OPT_IN_DETECTORS))
					.optional()
					.describe(
						"Opt-in detectors to run as well: content no scroll reaches, a fixed bar painted over, focus after Escape, scroll jank."
					),
			}),
		},
		async (input) => {
			const r = await auditScreen(input, { parts: partsFile });
			return r.isError ? fail(r.text) : text(r.text);
		}
	);
}
