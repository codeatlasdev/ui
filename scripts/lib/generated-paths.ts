// Files rebuilt by `bun install` / `bun run --cwd packages/ui manifest -- --skill`: a rebase takes
// either side and the land regenerates them. Hand-written files (docs/css-api.md, the demo id list
// in site/src/demos/catalog.ts) are never here: their conflicts are resolved by a person.
// Paths are repo-relative with `/` separators (what `git` prints on every OS).
// The generated references of the codeatlas-ui skill (packages/ui/scripts/manifest/skill.ts); the other files in
// references/ (layout.md, setup.md, ...) are hand-written. SKILL.md is hand-written too: only a block in it is generated.
const SKILL_REFERENCES = ".agents/skills/codeatlas-ui/references/";
const isGeneratedSkillReference = (path: string): boolean =>
	path.startsWith(`${SKILL_REFERENCES}components/`) ||
	path.startsWith(`${SKILL_REFERENCES}exports/`) ||
	["components.md", "exports.md", "incorrect-correct.md", "tokens.md", "rules.md", "demos.md"].some(
		(f) => path === `${SKILL_REFERENCES}${f}`
	);

export const isGenerated = (path: string): boolean =>
	path === "bun.lock" ||
	path === "packages/ui/MIGRATION.md" ||
	path === "packages/ui/src/lib/theme/public-tokens.ts" ||
	path === "packages/ui/src/lib/styles/transparency.css" ||
	isGeneratedSkillReference(path) ||
	// the Claude Code plugin's copy of .agents/skills (packages/ui/scripts/build-skills.ts)
	path.startsWith("plugins/codeatlas-ui/skills/") ||
	path.endsWith("/components.json") ||
	path.startsWith("site/public/api/v1/") ||
	(path.startsWith("site/public/gallery/") && path.endsWith(".md"));
