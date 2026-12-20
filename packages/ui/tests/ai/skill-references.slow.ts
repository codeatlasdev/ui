import { describe, expect, it } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import {
	buildManifest,
	componentMarkdown,
	NEEDS,
	needTable,
	skillReferences,
	withNeedTable,
} from "../../scripts/build-manifest.ts";

// Split from skills.test.ts (#1654): building the manifest takes 1.5 to 2.5 s, which the skill linter beside it does
// not need. `validate` runs this file with the other slow ones; CI's unit shards do not.
const SKILLS = resolve(import.meta.dir, "../../../../.agents/skills");
const dirs = readdirSync(SKILLS, { withFileTypes: true }).filter((e) => e.isDirectory());

/** Every file under `dir`, as paths relative to it with `/` separators. */
const filesUnder = (dir: string): string[] =>
	readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
		e.isDirectory() ? filesUnder(join(dir, e.name)).map((f) => `${e.name}/${f}`) : [e.name]
	);

describe("generated skill references are up to date (#1585)", () => {
	const root = join(SKILLS, "codeatlas-ui");
	const manifest = buildManifest();
	const files = skillReferences(manifest);
	const regen = "run: bun run --cwd packages/ui manifest -- --skill";

	it("has one file per component and one per export group, as the manifest builds them", () => {
		expect(Object.keys(files).filter((f) => f.startsWith("references/components/"))).toHaveLength(
			manifest.components.length
		);
		for (const [name, body] of Object.entries(files)) {
			expect(existsSync(join(root, name)), `${name} exists. ${regen}`).toBe(true);
			expect(readFileSync(join(root, name), "utf8"), `${name}. ${regen}`).toBe(body);
		}
	});

	it("keeps no stale file in the directories the generator owns", () => {
		for (const dir of ["components", "exports"]) {
			const onDisk = filesUnder(join(root, "references", dir)).map((f) => `references/${dir}/${f}`);
			expect(
				onDisk.filter((f) => !(f in files)),
				regen
			).toEqual([]);
		}
	});

	it("writes every prop of every component into its file", () => {
		for (const c of manifest.components) {
			const md = componentMarkdown(c);
			for (const p of c.props)
				expect(md, `${c.name}.${p.name}`).toContain(`\`${p.name}${p.optional ? "?" : ""}\``);
		}
	});

	it("rewrites the Need -> Component block of SKILL.md from the manifest", () => {
		const router = readFileSync(join(root, "SKILL.md"), "utf8");
		expect(withNeedTable(router, needTable(manifest)), regen).toBe(router);
	});

	it("names only components that exist, each once, in the hand map", () => {
		const names = new Set(manifest.components.map((c) => c.name));
		expect(NEEDS.flatMap((n) => n.use).filter((n) => !names.has(n))).toEqual([]);
		expect(NEEDS.map((n) => n.need).filter((n, i, all) => all.indexOf(n) !== i)).toEqual([]);
	});

	it("pairs the rules' fixes with the code pairs in incorrect-correct.md", () => {
		const md = readFileSync(join(root, "references/incorrect-correct.md"), "utf8");
		expect(md).toContain("<!-- ✗ Manual flex wrapper -->");
		expect(md).toContain("| `target-size` |");
	});

	it("leaves no mention of the removed API.md or the old companion file names in a skill", () => {
		const stale =
			/API\.md|\bLAYOUT\.md|\bPAGE-TEMPLATES\.md|\bAPPSHELL\.md|\bCOMPONENTS\.md|\bDEMOS\.md|\bANTIPATTERNS\.md/;
		const bad: string[] = [];
		for (const d of dirs)
			for (const f of filesUnder(join(SKILLS, d.name)).filter((x) => x.endsWith(".md")))
				if (stale.test(readFileSync(join(SKILLS, d.name, f), "utf8"))) bad.push(`${d.name}/${f}`);
		expect(bad).toEqual([]);
	});
});
