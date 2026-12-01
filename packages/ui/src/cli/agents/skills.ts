/**
 * The skills `init --agents` copies into a project. One source: `.agents/skills/*` of the repository, copied into the
 * package at build (`scripts/build-skills.ts`) so an installed version carries the skills that match its code. A copy
 * in a project is ours when it holds `STAMP` (the package and the version that wrote it); a directory without it is
 * the user's own skill of the same name and is never touched.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PACKAGE } from "./hooks.ts";

/** The skills a project gets: the router with its playbooks and references, and the two commands. */
export const INSTALL_SKILLS = ["codeatlas-ui", "ca-build-screen", "ca-audit"] as const;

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

/**
 * Where the skills are: the package's `skills/` once built (and in every published version), else the repository's
 * `.agents/skills`, which is what a build copies.
 */
export function packagedSkillsDir(): string {
	const root = packageRoot();
	for (const dir of [join(root, "skills"), join(root, "../../.agents/skills")])
		if (existsSync(join(dir, INSTALL_SKILLS[0], "SKILL.md"))) return dir;
	throw new Error("the codeatlas-ui skills are not in this package: run the package build");
}

/** Every file under `dir` as `/`-separated paths relative to it. */
export function filesUnder(dir: string): string[] {
	return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
		e.isDirectory() ? filesUnder(join(dir, e.name)).map((f) => `${e.name}/${f}`) : [e.name]
	);
}

/** The files of one skill, plus the stamp. */
export function readSkill(skillsDir: string, name: string, version: string): Map<string, Buffer> {
	const root = join(skillsDir, name);
	const files = new Map<string, Buffer>();
	for (const f of filesUnder(root).sort()) files.set(f, readFileSync(join(root, f)));
	files.set(STAMP, Buffer.from(stampText(version)));
	return files;
}

export type SkillState =
	| { state: "missing" }
	| { state: "foreign" }
	| { state: "managed"; version: string | null; same: boolean };

/** What `dir` holds compared to `files`: nothing, a skill that is not ours, or ours (and whether it is up to date). */
export function skillState(dir: string, files: Map<string, Buffer>): SkillState {
	if (!existsSync(dir)) return { state: "missing" };
	const stamp = join(dir, STAMP);
	if (!existsSync(stamp)) return { state: "foreign" };
	let version: string | null = null;
	try {
		version = JSON.parse(readFileSync(stamp, "utf8")).version ?? null;
	} catch {
		// an unreadable stamp: ours, and out of date
	}
	const onDisk = filesUnder(dir);
	const same =
		onDisk.length === files.size &&
		onDisk.every((f) => {
			const want = files.get(f);
			return (
				want !== undefined &&
				statSync(join(dir, f)).size === want.length &&
				readFileSync(join(dir, f)).equals(want)
			);
		});
	return { state: "managed", version, same };
}
