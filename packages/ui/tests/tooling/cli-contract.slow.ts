import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join, relative } from "node:path";

// #2169: `bun run release --help` started a release. Every repo script a package.json exposes answers `--help` and
// refuses an unknown option before it does anything, a script added later included.
const ROOT = join(import.meta.dir, "../../../..");

/** Scripts that take no arguments of their own. */
const EXEMPT: Record<string, string> = {
	"scripts/workflow/install-hooks.ts": "postinstall: nobody types it",
	"scripts/test/unit-tests.ts": "hands every argument to `bun test`",
};

/** The repo script behind each package.json entry: the last `.ts` of `bun a.ts … bun b.ts`. */
const entries = ["package.json", "packages/ui/package.json"].flatMap((file) => {
	const dir = join(ROOT, file, "..");
	const { scripts } = JSON.parse(readFileSync(join(ROOT, file), "utf8")) as {
		scripts: Record<string, string>;
	};
	return Object.values(scripts).flatMap((cmd) => {
		const script = cmd.startsWith("bun ") && cmd.match(/\S+\.ts\b/g)?.at(-1);
		return script ? [relative(ROOT, join(dir, script)).replaceAll("\\", "/")] : [];
	});
});
const scripts = [...new Set(entries)].filter((f) => !(f in EXEMPT)).sort();

/** No PATH: a script that ignored the option finds no git, gh or bun to do harm with. */
const run = (file: string, ...args: string[]) => {
	const r = Bun.spawnSync([process.execPath, join(ROOT, file), ...args], {
		cwd: ROOT,
		env: { HOME: process.env.HOME, PATH: "" },
	});
	return { code: r.exitCode, out: r.stdout.toString(), err: r.stderr.toString() };
};

describe("every repo command answers --help and refuses what it does not know (#2169)", () => {
	it("finds the commands", () => {
		expect(scripts).toContain("scripts/release/release.ts");
		expect(scripts.length).toBeGreaterThan(15);
	});

	it("an issue command refuses what is not an issue number", () => {
		for (const args of [["start"], ["start", "abc"], ["done", "12x"]]) {
			const r = run("scripts/workflow/issue.ts", ...args);
			expect(r.err).toContain(`issue:${args[0]} needs an issue number`);
			expect(r.code).toBe(2);
		}
	});

	for (const file of scripts)
		it(
			file,
			() => {
				// Read before it is run: a script without the helper is never started from here.
				expect(readFileSync(join(ROOT, file), "utf8")).toMatch(/\b(cli|helpOnly|runRatchet)\(/);
				const help = run(file, "--help");
				expect(help.out).toContain("usage: bun ");
				expect(help.code).toBe(0);
				if (file === "scripts/test/test.ts") return; // its flags go to `bun test`
				const wrong = run(file, "--no-such-option");
				expect(wrong.err).toContain("--no-such-option");
				expect(wrong.code).toBe(2);
			},
			30_000
		);
});
