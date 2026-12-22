// What `codeatlas-ui init` writes into an app's AGENTS.md, and the pages it points at. Kept inside
// src/cli so the CLI stays self-contained; scripts/ai-entry.ts re-exports it for the site and MCP.
export const SITE = "https://ui.codeatlas.com.br";

/** The GitHub repository as `owner/name`, and its web and npm addresses: the one place the repo is named. */
export const REPO = "codeatlasdev/ui";
export const REPO_URL = `https://github.com/${REPO}`;
export const NPM_URL = "https://www.npmjs.com/package/@codeatlasdev/ui";

/** Where the machine-readable endpoints live under the site root (and under `dist/` and `site/public/`). */
export const API_DIR = "api/v1";

/** Base URL of the machine-readable endpoints. */
export const API = `${SITE}/${API_DIR}`;

/** Endpoint paths under `API_DIR`, relative to it (the manifest writes the same paths to `dist/` and `site/public/`). */
export const API_PATHS = {
	catalog: "catalog.json",
	catalogTsv: "en/catalog.tsv",
	index: "index.json",
	/** The source of one demo as plain text; `{id}` stays literal in a template. */
	demoSource: (id: string) => `en/e/${id}.txt`,
} as const;

/** The absolute URL of an `API_PATHS` entry. */
export const apiUrl = (path: string) => `${API}/${path}`;

/** Docs pages an agent opens first, in this order. The slugs are checked against the real pages by a test. */
export const ENTRY_PAGES = {
	recipes: "getting-started/recipes",
	choosing: "getting-started/choosing",
	workarounds: "getting-started/workarounds",
	install: "getting-started/installation",
	agents: "getting-started/agents",
	aiAgents: "getting-started/ai-agents",
	reporting: "getting-started/reporting",
} as const;

/**
 * What an agent working in an app that consumes the package must know. Appended to llms-full.txt and
 * written by `codeatlas-ui init` into the app's AGENTS.md (between the markers below), so the next agent
 * that opens the project starts from the same rules. Contributor rules stay in the repo AGENTS.md.
 */
export const CONSUMER_GUIDE = `# Using @codeatlasdev/ui in this app

Docs entry point for agents: ${SITE}/llms.txt (recipes for app shell, list, form, settings, auth, landing, dashboard and theming; decision tables; common workarounds).

1. Find the screen type in the recipes and copy it whole; change only data, copy and theme.
2. Before writing CSS, a wrapper, a \`setTimeout\` or a local copy of a component, check ${SITE}/docs/${ENTRY_PAGES.choosing}/ and ${SITE}/docs/${ENTRY_PAGES.workarounds}/.
3. Never guess a prop. Ask the \`ca-ui-mcp\` MCP server (\`get_component\`, \`get_recipe\`, \`search_demos\`) or read \`node_modules/@codeatlasdev/ui/dist/components.json\` (\`.components[]\`, one entry per component; other exports under \`.exports[]\`). The installed version outranks every page and skill.
4. Pages are \`AppList\`, \`AppForm\`, \`AppSettings\`, \`PageShell\`, \`AuthLayout\`; \`AppShellLayout\` goes only in the layout of an authenticated route group, never in the root layout.
5. Layout is \`Flex\`, \`Stack\`, \`Grid\` with a spacing step (\`gap="4"\`, \`columns={3}\`). No layout CSS, no inline padding or margin, no raw colors: use \`--ca-*\` tokens. \`Row\`, \`GlassCard\` and \`GlassSurface\` are deprecated (\`Flex\`, \`Card\`, \`Surface\`; \`bunx @codeatlasdev/ui migrate --write\`).
6. Svelte 5 runes only. Import from \`@codeatlasdev/ui\`; charts, DataTable and CodeSnippet come from the \`/charts\`, \`/table\` and \`/code\` subpaths. Interface sound is opt-in: \`sound\` props on components do nothing until the app imports \`@codeatlasdev/ui/sound\` and shows \`SoundToggle\`; never use sound as the only signal.
7. One \`ThemeOptions\` object in \`src/lib/theme.ts\`, passed to the Vite plugin and the server hook (\`bunx @codeatlasdev/ui init --write\`). Override tokens by declaring \`--ca-*\` on \`:root\`.
8. Mobile: heights use \`var(--ca-vh)\`, never \`100vh\`; the 44px touch target is global.
9. Declare each screen's type before drawing it (composed, collection, long read, sections) and check it at every \`REFERENCE_VIEWPORTS\` size, short heights included, with \`auditLayout({ screen })\` from \`@codeatlasdev/ui/testing\`: a composed screen (\`PageShell fit\`) fits without scrolling. Look at a capture of every state, light and dark, before calling a screen done.
10. If the library blocks you: write \`// ca-ui-workaround(#<issue>): <why>\` and call \`report_issue\` with neutral names only.
11. Before you build, review or fix a screen, read the \`codeatlas-ui\` skill (\`.agents/skills/\` or \`.claude/skills/\`): it routes to a playbook. \`ca-build-screen\` and \`ca-audit\` are its two commands.
12. Done means: it renders; \`check_svelte\` (MCP, or \`./node_modules/.bin/codeatlas-ui check --changed\`) is clean; \`audit_screen\` is clean or each finding is answered (fixed, or kept with its rule id and why). At most 3 rounds of check, fix, check again. Close with **Made / Decisions / Checked / Left open**. A hook may run the check after each edit and before you stop, and lists only the findings new since the session started.
`;

/** Markers around the block \`init\` owns in the app's AGENTS.md: rerunning replaces what is between them. */
export const GUIDE_START = "<!-- codeatlas-ui:start -->";
export const GUIDE_END = "<!-- codeatlas-ui:end -->";

/** `src` (the app's AGENTS.md, null when there is none) with the guide block set: replaced between the markers, else appended. */
export function withGuide(src: string | null): string {
	const block = `${GUIDE_START}\n${CONSUMER_GUIDE.trim()}\n${GUIDE_END}\n`;
	if (src === null) return block;
	const start = src.indexOf(GUIDE_START);
	const end = src.indexOf(GUIDE_END);
	if (start >= 0 && end > start)
		return `${src.slice(0, start)}${block.trimEnd()}${src.slice(end + GUIDE_END.length)}`;
	return `${src.trimEnd()}\n\n${block}`;
}
