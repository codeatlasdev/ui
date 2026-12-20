import { afterAll, describe, expect, it } from "bun:test";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import {
	PLUGIN_SKILLS_DEST,
	SKILLS_DEST,
	SKILLS_SOURCE,
	syncSkills,
} from "../../scripts/build-skills.ts";
import { filesUnder } from "../../src/cli/agents/skills.ts";
import { cleanTmp, tmpDir } from "../_helpers/tmp";
import { fakeSkills } from "./agents-helpers";

afterAll(cleanTmp);

const PKG = resolve(import.meta.dir, "../..");
const tree = (dir: string): Record<string, string> =>
	Object.fromEntries(filesUnder(dir).map((f) => [f, readFileSync(join(dir, f), "utf8")]));

describe("skills shipped in the package (one source: .agents/skills)", () => {
	it("package.json ships skills/ next to dist/", () => {
		const files = JSON.parse(readFileSync(join(PKG, "package.json"), "utf8")).files as string[];
		expect(files).toContain("skills");
	});

	it("the build copies every skill of the source, byte for byte", () => {
		const dest = join(tmpDir("ca-skills-pkg-"), "skills");
		const count = syncSkills(SKILLS_SOURCE, dest);
		expect(count).toBe(readdirSync(SKILLS_SOURCE).length);
		expect(tree(dest)).toEqual(tree(SKILLS_SOURCE));
	}, 15000);

	it("replaces what was in the destination: a skill removed from the source is removed from the package", () => {
		const dest = join(tmpDir("ca-skills-pkg-"), "dest");
		syncSkills(SKILLS_SOURCE, dest);
		expect(existsSync(join(dest, "codeatlas-dx/SKILL.md"))).toBe(true);
		const small = fakeSkills();
		syncSkills(small, dest);
		expect(tree(dest)).toEqual(tree(small));
		expect(existsSync(join(dest, "codeatlas-dx"))).toBe(false);
	}, 15000);

	// `packages/ui/skills/` exists after `bun run build` (validate builds first); CI's unit shards do not build (#1613).
	const built = existsSync(SKILLS_DEST) && statSync(SKILLS_DEST).isDirectory();
	it.skipIf(!built)(
		"a built packaged copy has not drifted from the source",
		() => {
			const copy = tree(SKILLS_DEST);
			const source = tree(SKILLS_SOURCE);
			expect(Object.keys(copy).filter((f) => !(f in source))).toEqual([]);
			expect(Object.keys(source).filter((f) => !(f in copy))).toEqual([]);
			expect(Object.keys(source).filter((f) => copy[f] !== source[f])).toEqual([]);
		},
		15000
	);

	it("the committed copy in the Claude Code plugin has not drifted from the source either (bun run --cwd packages/ui manifest -- --skill)", () => {
		const copy = tree(PLUGIN_SKILLS_DEST);
		const source = tree(SKILLS_SOURCE);
		expect(Object.keys(copy).filter((f) => !(f in source))).toEqual([]);
		expect(Object.keys(source).filter((f) => !(f in copy))).toEqual([]);
		expect(Object.keys(source).filter((f) => copy[f] !== source[f])).toEqual([]);
	}, 15000);
});
