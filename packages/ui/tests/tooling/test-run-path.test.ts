import { afterAll, describe, expect, it } from "bun:test";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { delimiter, join } from "node:path";

// scripts/test/test-run.ts puts every node_modules/.bin from the cwd up to the repo root on PATH, so `vitest` and
// `playwright` start like under `bun run` (the land gate calls it from `sh`). Joined with ":" on
// Windows, whose delimiter is ";", the whole PATH became one entry and no binary started (#1248).
const ROOT = join(import.meta.dir, "../../../..");
const SCRIPT = join(ROOT, "scripts/test/test-run.ts");
mkdirSync(join(ROOT, ".cache"), { recursive: true });
const dir = mkdtempSync(join(ROOT, ".cache/ca-path-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("test-run PATH", () => {
	it("starts a binary that only node_modules/.bin has", () => {
		// The Bun that runs this, by another name: the first start of an installed one took up to 4 s on CI (#2757).
		const bin = join(dir, "node_modules/.bin");
		mkdirSync(bin, { recursive: true });
		if (process.platform === "win32") copyFileSync(process.execPath, join(bin, "only-here.exe"));
		else symlinkSync(process.execPath, join(bin, "only-here"));

		const env: Record<string, string> = {};
		for (const [k, v] of Object.entries(process.env)) {
			if (v === undefined || /^path$/i.test(k) || k.startsWith("CA_TEST_")) continue;
			env[k] = v;
		}
		// Timings of its own: not those of the run that started this suite, and a nested run leaves the real caches alone.
		env.CA_TEST_TIMINGS = join(dir, "timings.jsonl");
		env.PATH = (process.env.PATH ?? "")
			.split(delimiter)
			.filter((p) => !p.includes("node_modules"))
			.join(delimiter);
		const r = Bun.spawnSync([process.execPath, SCRIPT, "only-here", "--version"], {
			cwd: dir,
			env,
		});
		expect(r.stderr.toString()).not.toContain("could not start");
		expect(r.stdout.toString().trim()).toBe(Bun.version);
		expect(r.exitCode).toBe(0);
	});
});
