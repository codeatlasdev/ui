/**
 * The skills `init --agents` puts in a project. One source: `.agents/skills/*` of the repository, copied into the
 * package at build (`scripts/build-skills.ts`) so an installed version carries the skills that match its code. When
 * the project (or a workspace root above it) has the package in `node_modules`, each skill is a symlink to it, so a
 * package update needs no new `init`; otherwise it is a copy that holds `STAMP` (the package and the version that
 * wrote it). A directory without the stamp, or a link elsewhere, is the user's own skill and is never touched.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { relPosix, walkFiles } from "../paths.ts";
import { PACKAGE } from "./hooks.ts";

/** The file in a copied skill that marks it as ours and says which version wrote it. */
export const STAMP = ".codeatlas-ui.json";

export const stampText = (version: string): string =>
	`${JSON.stringify({ package: PACKAGE, version })}\n`;

/** The directory of the running package: the nearest parent with this package's `package.json`. */
export function packageRoot(from: string = fileURLToPath(import.meta.url)): string {
	for (let dir = dirname(from); dirname(dir) !== dir; dir = dirname(dir)) {
		try {
			if (JSON.parse(readFileSync(join(dir, "package.json"), "utf8")).name === PACKAGE) return dir;
		} catch {
			// no package.json here: keep walking up
		}
	}
	throw new Error(`${PACKAGE} package.json not found above ${from}`);
}

export const packageVersion = (): string =>
	JSON.parse(readFileSync(join(packageRoot(), "package.json"), "utf8")).version;

const ROUTER = "codeatlas-ui/SKILL.md";

/**
 * Where the skills are: the package's `skills/` once built (and in every published version), else the repository's
 * `.agents/skills`, which is what a build copies.
 */
export function packagedSkillsDir(): string {
	const root = packageRoot();
	for (const dir of [join(root, "skills"), join(root, "../../.agents/skills")])
		if (existsSync(join(dir, ROUTER))) return dir;
	throw new Error("the codeatlas-ui skills are not in this package: run the package build");
}

/** The skills of the package installed for `root`: its own `node_modules` or a workspace root's above it. */
export function installedSkillsDir(root: string): string | null {
	for (let dir = resolve(root); ; dir = dirname(dir)) {
		const skills = join(dir, "node_modules", PACKAGE, "skills");
		if (existsSync(join(skills, ROUTER))) return skills;
		if (dirname(dir) === dir) return null;
	}
}

/** Every skill in `skillsDir`: each directory with a `SKILL.md`. */
export const skillNames = (skillsDir: string): string[] =>
	readdirSync(skillsDir)
		.filter((n) => existsSync(join(skillsDir, n, "SKILL.md")))
		.sort();

/** Every file under `dir` as `/`-separated paths relative to it. */
export const filesUnder = (dir: string): string[] => walkFiles(dir).map((f) => relPosix(dir, f));

/** The files of one skill, plus the stamp. */
export function readSkill(skillsDir: string, name: string, version: string): Map<string, Buffer> {
	const root = join(skillsDir, name);
	const files = new Map<string, Buffer>();
	for (const f of filesUnder(root).sort()) files.set(f, readFileSync(join(root, f)));
	files.set(STAMP, Buffer.from(stampText(version)));
	return files;
}
