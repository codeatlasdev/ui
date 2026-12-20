/** The manifests ca-ui-mcp answers from (#1923), read once from dist/, and the reply helpers every tool shares. */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Recipe } from "../../../scripts/ai-entry.ts";
import type { AtlasFile } from "../../../scripts/atlas-markdown.ts";
import type {
	Manifest,
	ManifestDemo,
	ManifestGuide,
	ManifestSurface,
	ManifestToken,
	PartsFile,
} from "../../../scripts/build-manifest.ts";
import type { ReleaseFile } from "../../../scripts/changelog-markdown.ts";
import { indexEntries } from "../../../scripts/index-build.ts";
import type { StyleFile } from "../../../scripts/styles-markdown.ts";
import { type Equivalent } from "../equivalents.ts";
import { type MigrationFile } from "../migrations.ts";

// Bundled into dist/bin/ca-ui-mcp.js (and its chunks in dist/bin/); the manifests sit one level up in dist/.
export const DIST = join(dirname(fileURLToPath(import.meta.url)), "..");

function load<T>(file: string): T {
	return JSON.parse(readFileSync(join(DIST, file), "utf8"));
}

export const manifest = load<Manifest>("components.json");
export const tokens = load<{ tokens: ManifestToken[] }>("tokens.json").tokens;
export const guides = load<{ guides: ManifestGuide[] }>("guides.json").guides;
export const partsFile = load<PartsFile>("parts.json");
export const migrations = load<{ migrations: MigrationFile[] }>("migrations.json").migrations;
export const surfaces = load<{ surfaces: ManifestSurface[] }>("surfaces.json").surfaces;
// Like demos: a build from a tarball without equivalents/ must keep the other tools working.
export const equivalents = existsSync(join(DIST, "equivalents.json"))
	? load<{ rows: (Equivalent & { imports: Record<string, string> })[] }>("equivalents.json").rows
	: [];
// Like demos: a build without the docs site has no recipes, and the other tools must keep working.
export const recipes = existsSync(join(DIST, "recipes.json"))
	? load<{ recipes: Recipe[] }>("recipes.json").recipes
	: [];
// A build without site/ (from the published tarball) emits no demos: the other tools must keep working.
export const demos = existsSync(join(DIST, "demos.json")) ? load<ManifestDemo[]>("demos.json") : [];
// The published facets only (a facet still under review is never searchable), same entries as api/v1/index.json.
export const entries = indexEntries(demos);
// Like demos: a build from the tarball has no site/ data, and the other tools must keep working.
export const atlas = existsSync(join(DIST, "atlas.json"))
	? load<AtlasFile>("atlas.json")
	: undefined;
export const noAtlas = "No design atlas in this build (dist/atlas.json is missing).";
export const noDemos = "No demo catalog in this build (dist/demos.json is missing).";
// Like demos: a build from the tarball has no site/ data, and the other tools must keep working.
export const styles = existsSync(join(DIST, "styles.json"))
	? load<StyleFile>("styles.json")
	: undefined;
export const noStyles = "No design styles in this build (dist/styles.json is missing).";
// Like styles: the posts live in site/, so a build from the tarball has none.
export const releases = existsSync(join(DIST, "releases.json"))
	? load<ReleaseFile>("releases.json")
	: undefined;
export const noReleases = "No release posts in this build (dist/releases.json is missing).";

export const text = (s: string) => ({ content: [{ type: "text" as const, text: s }] });
export const fail = (s: string) => ({ ...text(s), isError: true });

/** Case-insensitive match that also forgives `-`, `_` and spaces ("app list" finds AppList). */
export const squash = (s: string) => s.toLowerCase().replace(/[\s_-]/g, "");
