/**
 * Builds the machine-readable API bundle consumed by the MCP server and the agent skill:
 *   dist/components.json  every exported component (props, snippets, public `ca-*` classes) and every
 *                         other runtime/type export of every entry point (`exports`: signature + summary)
 *   dist/tokens.json      every `--ca-*` custom property (core sheets + the other stylesheets), each marked
 *                         `public` (a consumer may set it) or internal, with the contrast pair of a colour role
 *   src/lib/theme/public-tokens.ts  the public names, the list `defineTheme({ aliases })` validates against
 *   dist/surfaces.json    every `<html data-style>` surface style, from materials.css (offline `list_surfaces`)
 *   dist/guides.json      the docs site pages as markdown (offline `get_guide`)
 *   dist/atlas.json       the design atlas as one markdown text per term + the verified references (offline
 *                         `search_terms`, `get_term`, `get_reference`); only in the monorepo (needs site/)
 *   dist/styles.json      the design-style pages as markdown, one per style (offline `get_style`)
 *   dist/releases.json    every release as markdown, newest first (offline `get_release`)
 *   --skill               also rewrites the generated parts of the agent skill .agents/skills/codeatlas-ui:
 *                         references/components/<Name>.md, references/exports/<entry>.md, the two indexes,
 *                         incorrect-correct.md, tokens.md, rules.md, demos.md and the Need -> Component block of SKILL.md
 *
 * How: every public entry (`API_ENTRIES`) is parsed with the TypeScript compiler API to find its components. Each goes
 * through svelte2tsx, and the AST of that output gives the `$props()` type (own members only; inherited HTML attributes
 * are `extends`), the defaults, JSDoc and `$bindable`. A TypeScript `Program` resolves everything else an entry exports.
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { cli } from "../../../scripts/lib/cli.ts";
import { loadMigrations, migrationMarkdown } from "../src/cli/migrations.ts";
import { relPosix } from "../src/cli/paths.ts";
import { buildAtlasFile } from "./atlas-markdown.ts";
import { PLUGIN_SKILLS_DEST, SKILLS_SOURCE, syncSkills } from "./build-skills.ts";
import { buildReleaseFile } from "./changelog-markdown.ts";
import { buildIndexFiles } from "./index-build.ts";
import { buildManifest } from "./manifest/components.ts";
import { buildDemos, checkCatalog } from "./manifest/demos.ts";
import { buildGuides, buildRecipes } from "./manifest/guides.ts";
import { API_DIR, DEMOS_DIR, ROOT } from "./manifest/paths.ts";
import { buildRules, rulesMarkdown } from "./manifest/rules.ts";
import {
	needTable,
	SKILL_GENERATED_DIRS,
	SKILL_GENERATED_FILES,
	skillReferences,
	withNeedTable,
} from "./manifest/skill.ts";
import { buildSurfaces, buildTokens, publicTokensModule } from "./manifest/tokens.ts";
import { buildParts, demosMarkdown } from "./manifest/writers.ts";
import { buildStyleFile } from "./styles-markdown.ts";

export type { Manifest, ManifestComponent, ManifestProp } from "./manifest/components.ts";
// The public API of the manifest builders: tests, the MCP server and the other scripts import from here.
export { buildManifest, componentDeprecated, componentDoc } from "./manifest/components.ts";
export type { ManifestDemo, ManifestMotion } from "./manifest/demos.ts";
export { buildDemos, checkCatalog, checkMeta, HELPERS, importedNames } from "./manifest/demos.ts";
export type { ManifestExportMember } from "./manifest/export-members.ts";
export type { ExportKind, ManifestExport } from "./manifest/exports.ts";
export { extractExports } from "./manifest/exports.ts";
export type { ManifestGuide } from "./manifest/guides.ts";
export { buildGuides, buildRecipes } from "./manifest/guides.ts";
export {
	componentMarkdown,
	componentsIndexMarkdown,
	entrySlug,
	exportGroups,
	exportsMarkdown,
	incorrectCorrectMarkdown,
	needTable,
	skillReferences,
	tokensMarkdown,
	withNeedTable,
} from "./manifest/skill.ts";
export { NEEDS } from "./manifest/skill-needs.ts";
export type { ManifestDataAttribute, ManifestPart, ManifestStyling } from "./manifest/styling.ts";
export { extractClasses } from "./manifest/classes.ts";
export {
	extractComponentTokens,
	extractDataAttributes,
	extractStyling,
} from "./manifest/styling.ts";
export type { ManifestSurface, ManifestToken } from "./manifest/tokens.ts";
export {
	buildSurfaces,
	buildTokens,
	extractSurfaces,
	extractTokens,
	publicTokensModule,
} from "./manifest/tokens.ts";
export type { PartsFile } from "./manifest/writers.ts";
export { buildParts, demosMarkdown, partsMarkdown } from "./manifest/writers.ts";

const SKILL_DIR = resolve(ROOT, "../../.agents/skills/codeatlas-ui");
const SKILL_ROUTER = join(SKILL_DIR, "SKILL.md");
const MIGRATION_MD = resolve(ROOT, "MIGRATION.md");
const PUBLIC_TOKENS = resolve(ROOT, "src/lib/theme/public-tokens.ts");
const SKILL_DEMOS = join(SKILL_DIR, "references/demos.md");
const SKILL_RULES = join(SKILL_DIR, "references/rules.md");

/**
 * What a manifest run writes into the git tree, as repo-relative paths (directories end in `/`). The land gate
 * (`scripts/lib/generated-paths.ts`, the one list of generated files) must accept every one of them, or a rebase
 * would take a side of a file the manifest rebuilds; `tests/issue-workflow.test.ts` checks it (#653).
 */
export const TREE_OUTPUTS = [
	// SKILL.md is not here: it is hand-written, the manifest only rewrites its Need -> Component block.
	...SKILL_GENERATED_DIRS.map((dir) => `${relPosix(resolve(ROOT, "../.."), SKILL_DIR)}/${dir}/`),
	// A real copy of every skill for the Claude Code plugin (a symlink out of the plugin is rejected, build-skills.ts).
	"plugins/codeatlas-ui/skills/",
	...SKILL_GENERATED_FILES.map((f) => relPosix(resolve(ROOT, "../.."), join(SKILL_DIR, f))),
	relPosix(resolve(ROOT, "../.."), SKILL_DEMOS),
	relPosix(resolve(ROOT, "../.."), SKILL_RULES),
	relPosix(resolve(ROOT, "../.."), MIGRATION_MD),
	relPosix(resolve(ROOT, "../.."), PUBLIC_TOKENS),
	`site/public/${API_DIR}/`,
	"site/public/gallery/",
];

if (import.meta.main) {
	const { flags } = cli({
		usage: `usage: bun run --cwd packages/ui manifest           write dist/*.json and the site's public API files
       bun run --cwd packages/ui manifest --skill   also rewrite the generated skill references
       bun run --cwd packages/ui manifest --check   validate the demo catalog, write nothing`,
		options: { check: { type: "boolean" }, skill: { type: "boolean" } },
	});
	const manifest = buildManifest();
	const tokens = buildTokens();
	const guides = buildGuides();
	// Dynamic import: site/ exists only in the monorepo; a build from a published tarball keeps the shipped files.
	const catalog = existsSync(DEMOS_DIR)
		? (await import("../../../site/src/demos/catalog.ts")).CATALOG
		: [];
	// Every run (build included) refuses an invalid registry: a demo without an id must never ship.
	const errors = catalog.length ? checkCatalog(catalog, manifest.components) : [];
	if (errors.length) {
		console.error(`demo catalog (site/src/demos/catalog.ts):\n  ${errors.join("\n  ")}`);
		process.exit(1);
	}
	if (flags.check) {
		const bare = manifest.components.filter((c) => !c.props.length && !c.snippets.length);
		console.log(
			`${manifest.components.length} components (${bare.length} without own props), ${tokens.length} tokens, ${guides.length} guides, ${catalog.length} demos`
		);
	} else {
		const dist = join(ROOT, "dist");
		mkdirSync(dist, { recursive: true });
		const write = (name: string, data: unknown) =>
			writeFileSync(join(dist, name), `${JSON.stringify(data, null, "\t")}\n`);
		write("components.json", manifest);
		write("tokens.json", { name: manifest.name, version: manifest.version, tokens });
		writeFileSync(PUBLIC_TOKENS, publicTokensModule(tokens));
		write("parts.json", buildParts(manifest));
		const migrations = loadMigrations();
		write("migrations.json", { name: manifest.name, version: manifest.version, migrations });
		writeFileSync(join(dist, "MIGRATION.md"), migrationMarkdown(migrations));
		write("surfaces.json", {
			name: manifest.name,
			version: manifest.version,
			surfaces: buildSurfaces(),
		});
		// Docs live in the monorepo's site/; a build from a published tarball keeps the shipped file.
		if (guides.length) {
			write("guides.json", { name: manifest.name, version: manifest.version, guides });
			write("recipes.json", {
				name: manifest.name,
				version: manifest.version,
				recipes: buildRecipes(guides),
			});
		}
		// The rules cite the sources of site/src/data/evidence: not in a tarball build either.
		if (existsSync(DEMOS_DIR)) write("rules.json", buildRules(manifest.name, manifest.version));
		if (existsSync(DEMOS_DIR)) write("atlas.json", buildAtlasFile());
		// The design-style pages need site/ (their data lives in site/src/data/styles): not in a tarball build.
		if (existsSync(DEMOS_DIR)) write("styles.json", buildStyleFile());
		// The release posts live in site/src/content/changelog: not in a tarball build either.
		if (existsSync(DEMOS_DIR)) write("releases.json", buildReleaseFile());
		const { demos, files } = catalog.length
			? buildDemos(manifest, catalog)
			: { demos: [], files: {} };
		if (demos.length) {
			write("demos.json", demos);
			const indexFiles = buildIndexFiles(demos, manifest.version);
			const siteRoot = resolve(ROOT, "../../site/public");
			for (const [name, body] of Object.entries(indexFiles)) {
				mkdirSync(dirname(join(siteRoot, name)), { recursive: true });
				writeFileSync(join(siteRoot, name), body);
			}
			for (const base of [join(dist, API_DIR), resolve(ROOT, "../../site/public", API_DIR)])
				for (const [name, body] of Object.entries(files)) {
					mkdirSync(dirname(join(base, name)), { recursive: true });
					writeFileSync(join(base, name), body);
				}
		}
		if (flags.skill) {
			// A removed component's file must go too: the two directories belong to the generator.
			for (const dir of SKILL_GENERATED_DIRS)
				rmSync(join(SKILL_DIR, dir), { recursive: true, force: true });
			for (const [name, body] of Object.entries(skillReferences(manifest))) {
				mkdirSync(dirname(join(SKILL_DIR, name)), { recursive: true });
				writeFileSync(join(SKILL_DIR, name), body);
			}
			writeFileSync(
				SKILL_ROUTER,
				withNeedTable(readFileSync(SKILL_ROUTER, "utf8"), needTable(manifest))
			);
			writeFileSync(MIGRATION_MD, migrationMarkdown(loadMigrations()));
			if (demos.length) writeFileSync(SKILL_DEMOS, demosMarkdown(demos));
			mkdirSync(dirname(SKILL_RULES), { recursive: true });
			writeFileSync(SKILL_RULES, rulesMarkdown());
			// Last: the plugin's copy is of the skills as they are now, generated references included.
			syncSkills(SKILLS_SOURCE, PLUGIN_SKILLS_DEST);
		}
		console.log(
			`manifest: ${manifest.components.length} components, ${tokens.length} tokens, ${guides.length} guides, ${demos.length} demos`
		);
	}
}
